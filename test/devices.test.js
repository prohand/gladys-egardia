import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { modeFromCommand, panelIds, PANEL_FEATURES } from '../src/devices/alarmPanel.js';
import { ALARM_MODE_VALUES } from '../src/egardia.js';

const gladys = createFakeGladys();
const SENSORS = [
  { id: '1', name: 'Front door', kind: 'door', state: 0 },
  { id: 'RF_00a3', name: 'Corridor', kind: 'motion', state: null },
];

test('the discovery holds the panel and one device per sensor', () => {
  const devices = buildDiscoveredDevices(gladys, SENSORS);
  assert.deepEqual(
    devices.map((device) => device.external_id),
    [
      'ext:test-integration:panel:area1',
      'ext:test-integration:sensor:1',
      'ext:test-integration:sensor:RF_00a3',
    ],
    'external ids are forever: never change them',
  );
  assert.deepEqual(
    devices.map((device) => device.features.map((feature) => feature.external_id.split(':').pop())),
    [['mode', 'armed'], ['opening'], ['motion']],
  );
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does: a refusal is a
  // 400 for the WHOLE list, so no device would show up in the Discovery tab.
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, SENSORS));
  assert.equal(fresh.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores these columns NOT NULL, without a default: a missing one
  // fails when the user clicks "Add" (HTTP 422).
  for (const device of buildDiscoveredDevices(gladys, SENSORS)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('no device is polled by Gladys: the controller reads the panel itself', () => {
  for (const device of buildDiscoveredDevices(gladys, SENSORS)) {
    assert.equal(device.should_poll, false, device.name);
    assert.equal(device.poll_frequency, undefined, device.name);
  }
});

test('the mode select offers the three alarm modes', () => {
  const [panel] = buildDiscoveredDevices(gladys, []);
  const mode = panel.features.find((feature) => feature.external_id.endsWith(':mode'));
  assert.deepEqual(
    mode.supported_options.map((option) => option.value),
    ALARM_MODE_VALUES,
  );
});

test('the panel features translate a command into an alarm mode', () => {
  const ids = panelIds(gladys);
  assert.equal(
    modeFromCommand(gladys, ids.feature(PANEL_FEATURES.MODE), 'armed_home'),
    'armed_home',
  );
  assert.equal(modeFromCommand(gladys, ids.feature(PANEL_FEATURES.ARMED), 1), 'armed_away');
  assert.equal(modeFromCommand(gladys, ids.feature(PANEL_FEATURES.ARMED), 0), 'disarmed');
  assert.equal(modeFromCommand(gladys, 'ext:test-integration:sensor:1:opening', 1), null);
  assert.throws(() => modeFromCommand(gladys, ids.feature(PANEL_FEATURES.MODE), 'panic'));
});
