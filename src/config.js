// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

import { PANEL_VERSIONS } from './egardia.js';

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  host: '',
  port: 80,
  username: '',
  password: '',
  version: 'GATE-01',
  // Seconds between two reads of the panel (own timer, see src/controller.js).
  poll_frequency: 30,
};

// Bounds of `poll_frequency`, as in the manifest.
export const MIN_POLL_SECONDS = 10;
export const MAX_POLL_SECONDS = 3600;

function toNumber(value, fallback) {
  const number = Number(value);
  return value === '' || value === null || value === undefined || !Number.isFinite(number)
    ? fallback
    : number;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const version = String(raw.version ?? DEFAULT_CONFIG.version).toUpperCase();
  const port = toNumber(raw.port, DEFAULT_CONFIG.port);
  const pollFrequency = toNumber(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // Users paste "http://192.168.1.20/" as often as "192.168.1.20".
    host: String(raw.host ?? '')
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/.*$/, ''),
    username: String(raw.username ?? ''),
    password: String(raw.password ?? ''),
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.port,
    version: PANEL_VERSIONS.includes(version) ? version : DEFAULT_CONFIG.version,
    poll_frequency: Math.min(Math.max(pollFrequency, MIN_POLL_SECONDS), MAX_POLL_SECONDS),
  };
}

/** True once the fields needed to reach the panel are filled in. */
export function isConfigured(config) {
  return Boolean(config.host && config.username && config.password);
}
