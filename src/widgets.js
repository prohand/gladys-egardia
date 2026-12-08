// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the state of the alarm, the panel
// connection, the active sensors, and buttons to arm or disarm.
//
// Each entry of WIDGETS is keyed by the widget `key` and exposes:
//   - get(controller, { language }): the content (`gladys.onWidgetGet`);
//   - action(controller, { actionKey, params }): a tapped button
//     (`gladys.onWidgetAction`).
//
// The content is checked by the tests with `validateWidgetContent`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ALARM_MODES, SENSOR_KINDS } from './egardia.js';
import { MODE_LABELS, UNKNOWN_MODE_LABEL, t } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const ALARM_STATUS_WIDGET = 'alarm_status';

// Keys of the `button` actions of the content (unique per content), with
// the mode each one asks for.
const ACTION_MODES = {
  arm_away: ALARM_MODES.ARMED_AWAY,
  arm_home: ALARM_MODES.ARMED_HOME,
  disarm: ALARM_MODES.DISARMED,
};

const MODE_COLORS = {
  [ALARM_MODES.DISARMED]: WIDGET_COLORS.SUCCESS,
  [ALARM_MODES.ARMED_HOME]: WIDGET_COLORS.WARNING,
  [ALARM_MODES.ARMED_AWAY]: WIDGET_COLORS.DANGER,
};

const BUTTONS = [
  {
    key: 'arm_away',
    mode: ALARM_MODES.ARMED_AWAY,
    label: t('Arm (away)', 'Armer (absence)', 'Scharf (weg)', 'Armar (ausente)'),
    icon: 'lock',
    style: 'primary',
  },
  {
    key: 'arm_home',
    mode: ALARM_MODES.ARMED_HOME,
    label: t('Arm (home)', 'Armer (présence)', 'Scharf (zu Hause)', 'Armar (en casa)'),
    icon: 'home',
    style: 'secondary',
  },
  {
    key: 'disarm',
    mode: ALARM_MODES.DISARMED,
    label: t('Disarm', 'Désarmer', 'Unscharf schalten', 'Desarmar'),
    icon: 'unlock',
    style: 'danger',
    // A dashboard can hang on a wall: ask before disarming.
    confirm: true,
  },
];

function connectionItem(snapshot) {
  const label = t('Panel', 'Centrale', 'Zentrale', 'Central');
  if (!snapshot.configured) {
    return {
      label,
      icon: 'settings',
      value: t('Not configured', 'Non configurée', 'Nicht eingerichtet', 'Sin configurar'),
      color: WIDGET_COLORS.WARNING,
    };
  }
  if (snapshot.reachable === true) {
    return {
      label,
      icon: 'wifi',
      value: t('Connected', 'Connectée', 'Verbunden', 'Conectada'),
      color: WIDGET_COLORS.SUCCESS,
    };
  }
  if (snapshot.reachable === false) {
    return {
      label,
      icon: 'wifi-off',
      value: t('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
      color: WIDGET_COLORS.DANGER,
    };
  }
  return {
    label,
    icon: 'wifi',
    value: t('Connecting…', 'Connexion…', 'Verbinden…', 'Conectando…'),
    color: WIDGET_COLORS.NEUTRAL,
  };
}

function activeSensorsItem(snapshot) {
  const names = snapshot.activeSensors.map((sensor) => sensor.name).join(', ');
  return {
    label: t(
      'Open / detecting',
      'Ouverts / en détection',
      'Offen / aktiv',
      'Abiertos / detectando',
    ),
    icon: 'alert-triangle',
    value:
      snapshot.activeSensors.length === 0
        ? t('None', 'Aucun', 'Keine', 'Ninguno')
        : names.length <= 40
          ? names
          : String(snapshot.activeSensors.length),
    color: snapshot.activeSensors.length === 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING,
  };
}

function sensorCountItem(snapshot) {
  const doors = snapshot.sensors.filter((sensor) => sensor.kind === SENSOR_KINDS.DOOR).length;
  const motions = snapshot.sensors.length - doors;
  return {
    label: t('Sensors', 'Capteurs', 'Sensoren', 'Sensores'),
    icon: 'radio',
    value: {
      en: `${doors} door contact(s), ${motions} motion sensor(s)`,
      fr: `${doors} contact(s), ${motions} détecteur(s)`,
      de: `${doors} Kontakt(e), ${motions} Melder`,
      es: `${doors} contacto(s), ${motions} detector(es)`,
    },
    color: WIDGET_COLORS.NEUTRAL,
  };
}

export const WIDGETS = {
  [ALARM_STATUS_WIDGET]: {
    async get(controller) {
      logger.debug(`onWidgetGet <- ${ALARM_STATUS_WIDGET}`);
      const snapshot = controller.snapshot();
      const mode = snapshot.mode;
      const components = [
        {
          type: 'status',
          items: [
            {
              label: t('Alarm', 'Alarme', 'Alarm', 'Alarma'),
              icon: mode === ALARM_MODES.DISARMED ? 'unlock' : 'lock',
              value: MODE_LABELS[mode] ?? UNKNOWN_MODE_LABEL,
              color: MODE_COLORS[mode] ?? WIDGET_COLORS.NEUTRAL,
            },
            connectionItem(snapshot),
            activeSensorsItem(snapshot),
            sensorCountItem(snapshot),
          ],
        },
      ];
      if (snapshot.configured) {
        for (const button of BUTTONS) {
          if (button.mode === mode) continue;
          components.push({
            type: 'button',
            label: button.label,
            icon: button.icon,
            style: button.style,
            action: button.confirm ? { key: button.key, confirm: true } : { key: button.key },
          });
        }
      }
      return {
        // The controller nudges the widget on every change it reads: the TTL
        // is a safety net.
        ttl_seconds: 60,
        components,
      };
    },

    // Resolve a short toast. After a successful action the core drops the
    // cached content and every open dashboard refetches it.
    async action(controller, { actionKey }) {
      logger.info(`onWidgetAction <- ${ALARM_STATUS_WIDGET}.${actionKey}`);
      if (!Object.hasOwn(ACTION_MODES, actionKey)) {
        // Throwing acks the action as failed: the message reaches the user.
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const mode = await controller.setMode(ACTION_MODES[actionKey]);
      const label = MODE_LABELS[mode];
      return {
        en: `Command sent: ${label.en}`,
        fr: `Commande envoyée : ${label.fr}`,
        de: `Befehl gesendet: ${label.de}`,
        es: `Orden enviada: ${label.es}`,
      };
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now (rate-limited
 * core-side to 1 per 10 s per widget, dropped while disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
