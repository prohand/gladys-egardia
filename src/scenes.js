// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by index.js with
// `gladys.onSceneAction(key, ...)`. Each handler receives the RESOLVED fields
// and resolves the declared `outputs`. The scene TRIGGERS are fired by the
// controller (src/controller.js) when it observes a change on the panel.
//
// A command sent by a scene never fires `alarm_mode_changed` (see
// COMMAND_ECHO_MS in src/controller.js): a scene bound to that event cannot
// loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { errorReason } from './egardia.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Arm or disarm the alarm. Throwing fails this action only: the scene logs
  // it and continues.
  async set_alarm_mode(controller, fields) {
    logger.info(`Scene action set_alarm_mode <- ${fields.mode}`);
    const mode = await controller.setMode(fields.mode);
    return { mode };
  },

  // Read the panel now and hand its state to the following actions. A panel
  // that does not answer is an output, not a failure: the scene author gates
  // on `reachable`.
  async refresh_status(controller) {
    logger.info('Scene action refresh_status');
    try {
      const snapshot = await controller.refresh();
      return {
        reachable: true,
        mode: snapshot.mode ?? '',
        armed: snapshot.mode !== null && snapshot.mode !== 'disarmed',
        active_sensors: snapshot.activeSensors.length,
        error: '',
      };
    } catch (err) {
      return {
        reachable: false,
        mode: '',
        armed: false,
        active_sensors: 0,
        error: errorReason(err),
      };
    }
  },
};
