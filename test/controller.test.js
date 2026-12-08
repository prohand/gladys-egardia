import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { EgardiaController, SCENE_TRIGGERS } from '../src/controller.js';
import { ACTIONS } from '../src/actions.js';
import { EgardiaAuthError } from '../src/egardia.js';
import { CONFIG, createTestController } from './fake-panel.js';

const MODE = 'ext:test-integration:panel:area1:mode';
const ARMED = 'ext:test-integration:panel:area1:armed';
const FRONT_DOOR = 'ext:test-integration:sensor:1:opening';

const lastText = (gladys, id) =>
  gladys.fake.states.filter((s) => s.device_feature_external_id === id).at(-1)?.text;

test('the first read publishes the devices, the states and the connection', async () => {
  const { gladys } = await createTestController();
  assert.equal(gladys.fake.discoveredDevices.length, 3, 'panel + 2 sensors');
  assert.equal(lastText(gladys, MODE), 'disarmed');
  assert.equal(gladys.fake.lastState(ARMED), 0);
  assert.equal(gladys.fake.lastState(FRONT_DOOR), 0);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read fires nothing');
});

test('a mode changed on the panel fires alarm_mode_changed', async () => {
  const { gladys, panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  await controller.refresh();
  assert.equal(lastText(gladys, MODE), 'armed_away');
  assert.equal(gladys.fake.lastState(ARMED), 1);
  assert.deepEqual(gladys.fake.sceneEvents.at(-1), {
    key: SCENE_TRIGGERS.ALARM_MODE_CHANGED,
    data: { mode: 'armed_away', previous_mode: 'disarmed' },
  });
  await controller.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'an unchanged mode fires nothing');
});

test('a mode changed by Gladys fires no event, so a scene cannot loop', async () => {
  const { gladys, panel, controller } = await createTestController();
  await controller.setMode('armed_home');
  assert.deepEqual(panel.commands, ['armed_home']);
  assert.equal(lastText(gladys, MODE), 'armed_home', 'feedback published right away');
  controller.stop();

  panel.mode = 'armed_home';
  await controller.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a refused command is corrected by the next read', async () => {
  const { gladys, controller } = await createTestController();
  await controller.setMode('armed_away');
  controller.stop();
  // The panel stayed disarmed (a door open, for instance).
  await controller.refresh();
  assert.equal(lastText(gladys, MODE), 'disarmed');
  assert.equal(gladys.fake.lastState(ARMED), 0);
});

test('a sensor that opens fires sensor_activated with the alarm mode', async () => {
  const { gladys, panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  panel.sensors[0].state = 1;
  await controller.refresh();
  assert.equal(gladys.fake.lastState(FRONT_DOOR), 1);
  const event = gladys.fake.sceneEvents.find((e) => e.key === SCENE_TRIGGERS.SENSOR_ACTIVATED);
  assert.deepEqual(event.data, {
    device: 'ext:test-integration:sensor:1',
    alarm_mode: 'armed_away',
    sensor_name: 'Front door',
    sensor_kind: 'door',
  });
  panel.sensors[0].state = 0;
  await controller.refresh();
  assert.equal(
    gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGERS.SENSOR_ACTIVATED).length,
    1,
    'the closing fires nothing',
  );
});

test('a sensor added on the panel is published for discovery', async () => {
  const { gladys, panel, controller } = await createTestController();
  panel.sensors.push({ id: '9', name: 'Garage', kind: 'door', state: 0 });
  await controller.refresh();
  assert.equal(gladys.fake.discoveredDevices.length, 4);
});

test('a panel that stops answering fires panel_unreachable once', async () => {
  const { gladys, panel, controller } = await createTestController();
  panel.fail = 'network';
  await assert.rejects(controller.refresh(), /ECONNREFUSED/);
  await assert.rejects(controller.refresh());
  const events = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGERS.PANEL_UNREACHABLE);
  assert.deepEqual(events, [
    { key: SCENE_TRIGGERS.PANEL_UNREACHABLE, data: { reason: 'network' } },
  ]);
  assert.equal(gladys.fake.connectionStatus.connected, false);

  panel.fail = null;
  await controller.refresh();
  assert.equal(gladys.fake.connectionStatus.connected, true, 'back online');
});

test('refused credentials are shown in the Configuration screen', async () => {
  const gladys = createFakeGladys({ config: CONFIG });
  const controller = new EgardiaController(gladys, {
    createClient: () => ({
      getMode: async () => {
        throw new EgardiaAuthError();
      },
    }),
  });
  await controller.configure(CONFIG);
  controller.stop();
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(JSON.stringify(gladys.fake.connectionStatus), /refused the user name or password/);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event without a previous success');
  assert.equal(gladys.fake.discoveredDevices.length, 1, 'the panel can already be added');
});

test('an unconfigured integration asks for its settings', async () => {
  const gladys = createFakeGladys();
  const controller = new EgardiaController(gladys, {
    createClient: () => assert.fail('the panel must not be called'),
  });
  await controller.configure({});
  assert.equal(gladys.fake.connectionStatus.connected, false);
  await assert.rejects(controller.setMode('armed_away'), /not configured/);
  assert.match(JSON.stringify(await ACTIONS.test_connection(controller)), /Fill in the address/);
});

test('onSetValue arms and disarms through the panel features', async () => {
  const { gladys, panel, controller } = await createTestController();
  await controller.handleSetValue({}, { external_id: ARMED }, 1);
  await controller.handleSetValue({}, { external_id: MODE }, 'disarmed');
  controller.stop();
  assert.deepEqual(panel.commands, ['armed_away', 'disarmed']);
  await assert.rejects(controller.handleSetValue({}, { external_id: FRONT_DOOR }, 1));
  assert.equal(lastText(gladys, MODE), 'disarmed');
});

test('the controller runs as wired in index.js, through the fake Gladys', async () => {
  const { gladys, panel, controller } = await createTestController();
  gladys.onSetValue((device, feature, value) => controller.handleSetValue(device, feature, value));
  const [device] = gladys.fake.discoveredDevices;
  const feature = device.features.find((f) => f.external_id === MODE);
  assert.deepEqual(await gladys.fake.setValue(device, feature, 'armed_home'), { success: true });
  controller.stop();
  assert.deepEqual(panel.commands, ['armed_home']);
});

test('the test_connection action reports the mode and the sensors', async () => {
  const { panel, controller } = await createTestController();
  panel.mode = 'armed_home';
  const message = await ACTIONS.test_connection(controller);
  assert.equal(message.en, 'Connected. Alarm: Armed (home). Sensors found: 2.');
  for (const lang of ['fr', 'de', 'es']) assert.ok(message[lang], `message.${lang}`);
  panel.fail = 'auth';
  assert.match((await ACTIONS.test_connection(controller)).en, /refused/);
});

test('the widget is nudged when what it shows changes', async () => {
  const { panel, controller, changes } = await createTestController();
  const before = changes();
  await controller.refresh();
  assert.equal(changes(), before, 'nothing changed');
  panel.sensors[1].state = 1;
  await controller.refresh();
  assert.equal(changes(), before + 1);
});
