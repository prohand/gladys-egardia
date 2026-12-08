// -----------------------------------------------------------------------------
// Device type: ALARM PANEL (area 1 of the Egardia / Woonveilig panel).
//
// Two features drive the same alarm:
//   - `mode`  : a `text`/`select` feature, the three modes of the panel
//               (disarmed, armed away, armed home) as a drop-down;
//   - `armed` : a switch, on when the alarm is armed (away or home). Turning
//               it on arms the alarm (away), turning it off disarms it — the
//               simple toggle for dashboards and numeric scene conditions.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { ALARM_MODES, ALARM_MODE_VALUES } from '../egardia.js';
import { MODE_LABELS } from '../i18n.js';

const DEVICE_TYPE = 'panel';

// The panel's HTTP interface exposes no serial number, and its address can
// change: the area number is the stable identifier it gives. The commands
// target area 1, like Home Assistant does. Never change it: Gladys keys the
// device, its history and the scenes on it.
const PLATFORM_ID = 'area1';

export const PANEL_FEATURES = { MODE: 'mode', ARMED: 'armed' };

export function panelIds(gladys) {
  return gladys.externalIds(DEVICE_TYPE, PLATFORM_ID);
}

export function buildPanelDevice(gladys) {
  const ids = panelIds(gladys);
  return {
    name: 'Egardia alarm',
    external_id: ids.device,
    // The integration reads the panel with its own timer (src/controller.js),
    // at the interval of the config: Gladys does not poll it.
    should_poll: false,
    features: [
      {
        name: 'Alarm mode',
        external_id: ids.feature(PANEL_FEATURES.MODE),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.SELECT,
        min: 0,
        max: 0,
        read_only: false,
        has_feedback: true,
        keep_history: false,
        supported_options: ALARM_MODE_VALUES.map((value, index) => ({
          value,
          label: MODE_LABELS[value].en,
          sort_order: index,
        })),
      },
      {
        name: 'Armed',
        external_id: ids.feature(PANEL_FEATURES.ARMED),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
    ],
  };
}

/** States of the panel features for a mode (one of ALARM_MODES). */
export function panelStates(gladys, mode) {
  const ids = panelIds(gladys);
  return [
    { device_feature_external_id: ids.feature(PANEL_FEATURES.MODE), text: mode },
    {
      device_feature_external_id: ids.feature(PANEL_FEATURES.ARMED),
      state: mode === ALARM_MODES.DISARMED ? 0 : 1,
    },
  ];
}

/**
 * The alarm mode a command on a panel feature asks for, or null when the
 * feature is not one of the panel's.
 */
export function modeFromCommand(gladys, featureExternalId, value) {
  const ids = panelIds(gladys);
  if (featureExternalId === ids.feature(PANEL_FEATURES.MODE)) {
    const mode = String(value);
    if (!ALARM_MODE_VALUES.includes(mode)) {
      throw new Error(`Unknown alarm mode "${mode}"`);
    }
    return mode;
  }
  if (featureExternalId === ids.feature(PANEL_FEATURES.ARMED)) {
    return Number(value) === 1 ? ALARM_MODES.ARMED_AWAY : ALARM_MODES.DISARMED;
  }
  return null;
}
