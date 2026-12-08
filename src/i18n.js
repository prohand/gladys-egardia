// -----------------------------------------------------------------------------
// Texts shown to the user by the code (action messages, widget content,
// connection status). Gladys picks the language of the user from these
// multi-language objects, with `en` as the fallback.
// -----------------------------------------------------------------------------

import { ALARM_MODES } from './egardia.js';

/** Build a multi-language text. */
export const t = (en, fr, de, es) => ({ en, fr, de, es });

export const MODE_LABELS = {
  [ALARM_MODES.DISARMED]: t('Disarmed', 'Désarmée', 'Unscharf', 'Desarmada'),
  [ALARM_MODES.ARMED_AWAY]: t(
    'Armed (away)',
    'Armée (absence)',
    'Scharf (abwesend)',
    'Armada (ausente)',
  ),
  [ALARM_MODES.ARMED_HOME]: t(
    'Armed (home)',
    'Armée (présence)',
    'Scharf (zu Hause)',
    'Armada (en casa)',
  ),
};

export const UNKNOWN_MODE_LABEL = t('Unknown', 'Inconnu', 'Unbekannt', 'Desconocido');

// Connection status shown in the Configuration screen, per failure reason.
export const CONNECTION_MESSAGES = {
  not_configured: t(
    'Fill in the address, user name and password of the panel.',
    "Renseignez l'adresse, l'utilisateur et le mot de passe de la centrale.",
    'Adresse, Benutzername und Passwort der Zentrale eintragen.',
    'Indique la dirección, el usuario y la contraseña de la central.',
  ),
  auth: t(
    'The panel refused the user name or password.',
    "La centrale a refusé l'utilisateur ou le mot de passe.",
    'Die Zentrale hat Benutzername oder Passwort abgelehnt.',
    'La central rechazó el usuario o la contraseña.',
  ),
  version: t(
    'The panel does not answer like the chosen version: try another one.',
    'La centrale ne répond pas comme la version choisie : essayez-en une autre.',
    'Die Zentrale antwortet nicht wie die gewählte Version: eine andere versuchen.',
    'La central no responde como la versión elegida: pruebe otra.',
  ),
  network: t(
    'The panel does not answer: check its address and port.',
    'La centrale ne répond pas : vérifiez son adresse et son port.',
    'Die Zentrale antwortet nicht: Adresse und Port prüfen.',
    'La central no responde: compruebe su dirección y su puerto.',
  ),
};
