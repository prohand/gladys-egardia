import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SCENE_TRIGGERS } from '../src/controller.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createTestController } from './fake-panel.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function assertDeclaredOutputs(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const [name, value] of Object.entries(outputs)) {
    assert.ok(declared.includes(name), `output "${name}" is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `output "${name}" must be a scalar`);
  }
}

// Fire every trigger once, then check each event against its declaration.
async function fireEveryTrigger() {
  const { gladys, panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  panel.sensors[0].state = 1;
  await controller.refresh();
  panel.fail = 'network';
  await controller.refresh().catch(() => {});
  return gladys.fake.sceneEvents;
}

test('every scene event only carries keys its trigger declares', async () => {
  const events = await fireEveryTrigger();
  assert.deepEqual(
    [...new Set(events.map((event) => event.key))].sort(),
    Object.values(SCENE_TRIGGERS).sort(),
    'every trigger is fired',
  );
  for (const { key, data } of events) {
    const trigger = declarationOf('scene_triggers', key);
    // The core keeps the `fields` keys (filters) and the `variables` keys:
    // any other key would be silently dropped.
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} is a primitive`);
    }
  }
});

test('the values of the events are among the options of their filters', async () => {
  for (const { key, data } of await fireEveryTrigger()) {
    const trigger = declarationOf('scene_triggers', key);
    for (const field of trigger.fields.filter((f) => f.options)) {
      const values = field.options.map((option) => option.value);
      assert.ok(values.includes(data[field.key]), `${key}: ${field.key} = ${data[field.key]}`);
    }
  }
});

test('set_alarm_mode sends the mode and returns the declared outputs', async () => {
  const { panel, controller } = await createTestController();
  const outputs = await SCENE_ACTIONS.set_alarm_mode(controller, { mode: 'armed_home' });
  controller.stop();
  assert.deepEqual(outputs, { mode: 'armed_home' });
  assert.deepEqual(panel.commands, ['armed_home']);
  assertDeclaredOutputs('set_alarm_mode', outputs);
});

test('set_alarm_mode fails when the panel does not answer', async () => {
  const { panel, controller } = await createTestController();
  panel.fail = 'network';
  await assert.rejects(SCENE_ACTIONS.set_alarm_mode(controller, { mode: 'disarmed' }));
});

test('refresh_status reads the panel and returns the declared outputs', async () => {
  const { panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  panel.sensors[1].state = 1;
  const outputs = await SCENE_ACTIONS.refresh_status(controller, {});
  assert.deepEqual(outputs, {
    reachable: true,
    mode: 'armed_away',
    armed: true,
    active_sensors: 1,
    error: '',
  });
  assertDeclaredOutputs('refresh_status', outputs);
});

test('refresh_status reports an unreachable panel through its outputs', async () => {
  // Not a failure: a scene action is never a condition, the scene author
  // gates the following actions on the output instead.
  const { panel, controller } = await createTestController();
  panel.fail = 'auth';
  const outputs = await SCENE_ACTIONS.refresh_status(controller, {});
  assert.equal(outputs.reachable, false);
  assert.equal(outputs.error, 'auth');
  assertDeclaredOutputs('refresh_status', outputs);
});
