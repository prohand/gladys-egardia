import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { EgardiaController } from '../src/controller.js';
import { ALARM_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { createTestController } from './fake-panel.js';

const widget = WIDGETS[ALARM_STATUS_WIDGET];
const getContent = (controller) =>
  widget.get(controller, { settings: {}, language: 'en', units: 'metric' });
const statusOf = (content) => content.components.find((c) => c.type === 'status');
const buttonsOf = (content) => content.components.filter((c) => c.type === 'button');

test('the alarm_status content is rendered exactly as sent', async () => {
  const { controller } = await createTestController();
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(await getContent(controller)), []);
});

test('the content shows the mode, the panel and the active sensors', async () => {
  const { panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  panel.sensors[0].state = 1;
  await controller.refresh();
  const content = await getContent(controller);
  assert.deepEqual(validateWidgetContent(content), []);
  const [mode, connection, active] = statusOf(content).items;
  assert.equal(mode.value.en, 'Armed (away)');
  assert.equal(mode.color, 'danger');
  assert.equal(connection.value.en, 'Connected');
  assert.equal(active.value, 'Front door');
  for (const item of statusOf(content).items) {
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(item.label[lang], `label.${lang}`);
    }
  }
});

test('the buttons offer the other modes, and disarming asks first', async () => {
  const { panel, controller } = await createTestController();
  panel.mode = 'armed_away';
  await controller.refresh();
  const buttons = buttonsOf(await getContent(controller));
  assert.deepEqual(
    buttons.map((button) => button.action.key),
    ['arm_home', 'disarm'],
  );
  assert.equal(buttons.find((b) => b.action.key === 'disarm').action.confirm, true);
});

test('an unreachable or unconfigured panel is a valid content too', async () => {
  const { panel, controller } = await createTestController();
  panel.fail = 'network';
  await controller.refresh().catch(() => {});
  const content = await getContent(controller);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(statusOf(content).items[1].value.en, 'Unreachable');

  const unconfigured = new EgardiaController(createFakeGladys());
  const empty = await getContent(unconfigured);
  assert.deepEqual(validateWidgetContent(empty), []);
  assert.equal(buttonsOf(empty).length, 0, 'no button without a panel');
});

test('every button action is handled and answers a short toast', async () => {
  const { panel, controller } = await createTestController();
  for (const { action } of buttonsOf(await getContent(controller))) {
    const message = await widget.action(controller, {
      actionKey: action.key,
      params: action.params ?? {},
      settings: {},
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang] && message[lang].length <= 200, `toast.${lang}`);
    }
  }
  controller.stop();
  assert.deepEqual(panel.commands, ['armed_away', 'armed_home']);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { controller } = await createTestController();
  await assert.rejects(
    widget.action(controller, { actionKey: 'unknown', params: {}, settings: {} }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
