// Test helper (no test inside): a stub Egardia panel and a controller wired
// to the SDK's fake Gladys. Never touches the network.

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { EgardiaController } from '../src/controller.js';
import { EgardiaAuthError } from '../src/egardia.js';

export const CONFIG = {
  host: '192.168.1.20',
  port: 80,
  username: 'admin',
  password: 's3cret',
  version: 'GATE-01',
  poll_frequency: 30,
};

/** A panel whose state the test edits; `fail` makes the next reads throw. */
export function createStubPanel() {
  const panel = {
    mode: 'disarmed',
    sensors: [
      { id: '1', name: 'Front door', kind: 'door', state: 0 },
      { id: '2', name: 'Living room', kind: 'motion', state: 0 },
    ],
    fail: null, // null | 'network' | 'auth'
    commands: [],
  };
  const check = () => {
    if (panel.fail === 'auth') throw new EgardiaAuthError();
    if (panel.fail) throw new Error('connect ECONNREFUSED');
  };
  panel.createClient = () => ({
    async getMode() {
      check();
      return panel.mode;
    },
    async getSensors() {
      check();
      return panel.sensors.map((sensor) => ({ ...sensor }));
    },
    async setMode(mode) {
      check();
      panel.commands.push(mode);
      return '1';
    },
  });
  return panel;
}

/** A configured controller on a fake Gladys, its loop stopped. */
export async function createTestController({ config = CONFIG } = {}) {
  const gladys = createFakeGladys({ config });
  const panel = createStubPanel();
  let changes = 0;
  const controller = new EgardiaController(gladys, {
    createClient: panel.createClient,
    onChange: () => {
      changes += 1;
    },
  });
  await controller.configure(config);
  controller.stop();
  return { gladys, panel, controller, changes: () => changes };
}
