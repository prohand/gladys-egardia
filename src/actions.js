// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen (manifest
// `actions`), registered by index.js with `gladys.onAction(key, ...)`. The
// resolved message is shown under the button.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { errorReason } from './egardia.js';
import { CONNECTION_MESSAGES, MODE_LABELS, UNKNOWN_MODE_LABEL } from './i18n.js';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  // Read the panel with the saved settings, then re-publish the devices so
  // the sensors appear in the Discovery tab.
  async test_connection(controller) {
    logger.info('Action test_connection');
    if (!controller.snapshot().configured) {
      return CONNECTION_MESSAGES.not_configured;
    }
    let snapshot;
    try {
      snapshot = await controller.refresh();
    } catch (err) {
      return CONNECTION_MESSAGES[errorReason(err)];
    }
    await controller.publishDevices();
    const mode = MODE_LABELS[snapshot.mode] ?? UNKNOWN_MODE_LABEL;
    const count = snapshot.sensors.length;
    return {
      en: `Connected. Alarm: ${mode.en}. Sensors found: ${count}.`,
      fr: `Connectée. Alarme : ${mode.fr}. Capteurs trouvés : ${count}.`,
      de: `Verbunden. Alarm: ${mode.de}. Gefundene Sensoren: ${count}.`,
      es: `Conectada. Alarma: ${mode.es}. Sensores encontrados: ${count}.`,
    };
  },
};
