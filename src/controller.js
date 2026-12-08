// -----------------------------------------------------------------------------
// Runtime of the integration: reads the panel at the configured interval,
// publishes the states, fires the scene triggers and runs the commands.
//
// Written against the SDK client it receives (the real one in index.js, the
// SDK's fake Gladys in the tests) and an Egardia client factory (the real
// HTTP client, or a stub in the tests).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ALARM_MODE_VALUES, createEgardiaClient, errorReason } from './egardia.js';
import { isConfigured, normalizeConfig } from './config.js';
import { buildDiscoveredDevices } from './devices/index.js';
import { modeFromCommand, panelIds, panelStates } from './devices/alarmPanel.js';
import { sensorFeatureExternalId, sensorIds } from './devices/sensor.js';
import { CONNECTION_MESSAGES } from './i18n.js';

const logger = createLogger({ name: 'egardia' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field. Keys
// are forever: scenes store them.
export const SCENE_TRIGGERS = {
  ALARM_MODE_CHANGED: 'alarm_mode_changed',
  SENSOR_ACTIVATED: 'sensor_activated',
  PANEL_UNREACHABLE: 'panel_unreachable',
};

export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGERS);

// An unchanged state is re-sent this often, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

// A mode change observed within this delay after Gladys asked for it is
// Gladys' own doing: it fires no `alarm_mode_changed` event, so a scene
// reacting to that event cannot loop through the integration.
const COMMAND_ECHO_MS = 2 * 60 * 1000;

// Read the panel again shortly after a command, to confirm the new mode.
const CONFIRM_DELAY_MS = 5000;

export class EgardiaController {
  /**
   * @param {object} gladys - SDK client.
   * @param {{ createClient?: Function, onChange?: Function }} [options]
   *   `createClient(config)` builds the panel client; `onChange()` is called
   *   when what the dashboard widget shows changed.
   */
  constructor(gladys, { createClient = createEgardiaClient, onChange = () => {} } = {}) {
    this.gladys = gladys;
    this.createClient = createClient;
    this.onChange = onChange;
    this.config = normalizeConfig();
    this.timer = null;
    this.confirmTimer = null;
    this.inflight = null;
    this.resetState();
  }

  resetState() {
    // Last mode read on the panel (undefined = never read).
    this.mode = undefined;
    // Sensors read on the panel, by id.
    this.sensors = new Map();
    // true / false once known, null before the first read.
    this.reachable = null;
    this.lastError = null;
    this.lastReadAt = null;
    // Last mode Gladys asked for, to tell its echo from a change on the panel.
    this.commanded = null;
  }

  /** Apply a new configuration and restart the reading loop. */
  async configure(rawConfig) {
    this.stop();
    this.config = normalizeConfig(rawConfig);
    this.resetState();
    if (!isConfigured(this.config)) {
      await this.gladys.setConnectionStatus(false, CONNECTION_MESSAGES.not_configured);
      await this.gladys.publishDiscoveredDevices([]);
      this.onChange();
      return;
    }
    await this.refreshSafely();
    // Publish the panel device even when the panel is unreachable right now,
    // so the user can already add it.
    if (this.reachable === false) {
      await this.publishDevices();
    }
    this.timer = setInterval(() => this.refreshSafely(), this.config.poll_frequency * 1000);
    this.timer.unref?.();
  }

  stop() {
    clearInterval(this.timer);
    clearTimeout(this.confirmTimer);
    this.timer = null;
    this.confirmTimer = null;
  }

  client() {
    return this.createClient(this.config);
  }

  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(
      buildDiscoveredDevices(this.gladys, [...this.sensors.values()]),
    );
  }

  /** Read the panel, logging a failure instead of throwing (timer path). */
  async refreshSafely() {
    try {
      return await this.refresh();
    } catch (err) {
      logger.warn(`Panel read failed: ${err.message}`);
      return null;
    }
  }

  /**
   * Read the panel now: mode and sensors. Concurrent calls share the same
   * read. Resolves the snapshot, rejects when the panel cannot be read.
   */
  refresh() {
    if (!isConfigured(this.config)) {
      return Promise.reject(new Error('The integration is not configured'));
    }
    if (!this.inflight) {
      this.inflight = this.readPanel().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  async readPanel() {
    let mode;
    let sensors;
    try {
      const client = this.client();
      mode = await client.getMode();
      sensors = await client.getSensors();
    } catch (err) {
      await this.markUnreachable(err);
      throw err;
    }
    await this.markReachable();
    this.lastReadAt = new Date();
    // The mode first: a sensor event carries the mode the alarm is in.
    const modeChanged = await this.applyMode(mode);
    const sensorsChanged = await this.applySensors(sensors);
    if (modeChanged || sensorsChanged) {
      this.onChange();
    }
    return this.snapshot();
  }

  async markUnreachable(err) {
    const reason = errorReason(err);
    const wasReachable = this.reachable;
    const sameError = this.reachable === false && this.lastError === reason;
    this.reachable = false;
    this.lastError = reason;
    if (sameError) {
      return;
    }
    logger.warn(`The panel cannot be read (${reason}): ${err.message}`);
    await this.gladys.setConnectionStatus(false, CONNECTION_MESSAGES[reason]);
    // An event on the transition only: a panel that never answered since the
    // start is a configuration problem, shown in the Configuration screen.
    if (wasReachable === true) {
      await this.publishEvent(SCENE_TRIGGERS.PANEL_UNREACHABLE, { reason });
    }
    this.onChange();
  }

  async markReachable() {
    if (this.reachable === true) {
      return;
    }
    if (this.reachable === false) {
      logger.info('The panel answers again');
    }
    this.reachable = true;
    this.lastError = null;
    await this.gladys.setConnectionStatus(true);
    this.onChange();
  }

  async applyMode(mode) {
    if (mode === null) {
      logger.warn('The panel reports a mode Gladys does not know: state left unchanged');
      return false;
    }
    await this.gladys.publishChangedStates(panelStates(this.gladys, mode), {
      heartbeat: STATE_HEARTBEAT_MS,
    });
    const previous = this.mode;
    this.mode = mode;
    if (previous === undefined || previous === mode) {
      return previous === undefined;
    }
    logger.info(`Alarm mode: ${previous} -> ${mode}`);
    const commanded = this.commanded;
    const echo =
      commanded && commanded.mode === mode && Date.now() - commanded.at <= COMMAND_ECHO_MS;
    if (echo) {
      this.commanded = null;
    } else {
      await this.publishEvent(SCENE_TRIGGERS.ALARM_MODE_CHANGED, {
        mode,
        previous_mode: previous,
      });
    }
    return true;
  }

  async applySensors(sensors) {
    const previous = this.sensors;
    this.sensors = new Map(sensors.map((sensor) => [sensor.id, sensor]));
    let changed = false;

    const known = [...previous.keys()].sort().join(',');
    const current = [...this.sensors.keys()].sort().join(',');
    const namesChanged = sensors.some((sensor) => previous.get(sensor.id)?.name !== sensor.name);
    if (known !== current || namesChanged) {
      // A sensor added or removed on the panel: show it in the Discovery tab.
      await this.publishDevices();
      changed = true;
    }

    const states = sensors
      .filter((sensor) => sensor.state !== null)
      .map((sensor) => ({
        device_feature_external_id: sensorFeatureExternalId(this.gladys, sensor),
        state: sensor.state,
      }));
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }

    for (const sensor of sensors) {
      const before = previous.get(sensor.id)?.state;
      if (before !== sensor.state) {
        changed = true;
      }
      // One event per 0 -> 1 transition, never on the first read.
      if (before === 0 && sensor.state === 1) {
        await this.publishEvent(SCENE_TRIGGERS.SENSOR_ACTIVATED, {
          device: sensorIds(this.gladys, sensor).device,
          alarm_mode: this.mode ?? null,
          sensor_name: sensor.name,
          sensor_kind: sensor.kind,
        });
      }
    }
    return changed;
  }

  async publishEvent(key, data) {
    try {
      await this.gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.error(`Scene event ${key} refused`, err);
    }
  }

  /**
   * Switch the alarm to `mode` (one of ALARM_MODES). Resolves once the panel
   * accepted the command; the new state is published right away and
   * confirmed by a read a few seconds later.
   */
  async setMode(mode) {
    if (!ALARM_MODE_VALUES.includes(mode)) {
      throw new Error(`Unknown alarm mode "${mode}"`);
    }
    if (!isConfigured(this.config)) {
      throw new Error('The integration is not configured');
    }
    logger.info(`Command: alarm mode -> ${mode}`);
    try {
      const result = await this.client().setMode(mode);
      logger.debug(`Panel answer to the command: ${result}`);
    } catch (err) {
      await this.markUnreachable(err);
      throw err;
    }
    this.commanded = { mode, at: Date.now() };
    // Feedback now; the confirmation read corrects it if the panel refused
    // to switch (an open door, for instance).
    await this.gladys.publishChangedStates(panelStates(this.gladys, mode));
    clearTimeout(this.confirmTimer);
    this.confirmTimer = setTimeout(() => this.refreshSafely(), CONFIRM_DELAY_MS);
    this.confirmTimer.unref?.();
    this.onChange();
    return mode;
  }

  /** Handler of `onSetValue`: a command on a panel feature. */
  async handleSetValue(device, feature, value) {
    const mode = modeFromCommand(this.gladys, feature.external_id, value);
    if (mode === null) {
      throw new Error(`No command handler for ${feature.external_id}`);
    }
    await this.setMode(mode);
  }

  /** Handler of `onScanRequest`: read the sensors, then publish the devices. */
  async discover() {
    if (!isConfigured(this.config)) {
      await this.gladys.publishDiscoveredDevices([]);
      return;
    }
    await this.refreshSafely();
    await this.publishDevices();
  }

  /** What the widget and the scene actions show. */
  snapshot() {
    const sensors = [...this.sensors.values()];
    return {
      configured: isConfigured(this.config),
      reachable: this.reachable,
      reason: this.lastError,
      mode: this.mode ?? null,
      sensors,
      activeSensors: sensors.filter((sensor) => sensor.state === 1),
      lastReadAt: this.lastReadAt,
      panelExternalId: panelIds(this.gladys).device,
    };
  }
}
