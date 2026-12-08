// -----------------------------------------------------------------------------
// Local client of the Egardia / Woonveilig alarm panel.
//
// The panel serves a small web interface on the home network: the same
// requests as the `pythonegardia` library used by Home Assistant, over plain
// HTTP with Basic authentication (the user name and password of the panel or
// of the Egardia / Woonveilig account):
//
//   GET  /action/panelCondGet                 current mode of area 1
//   POST /action/panelCondPost  area=1&mode=N change the mode
//   GET  /action/sensorListGet                sensors (WV-1716, GATE-01)
//   GET  /action/deviceListGet                sensors (GATE-02, GATE-03)
//
// The panel answers in a JavaScript-like format (`/*-secure- {...} */`, keys
// not always quoted), parsed by `parsePanelJson`. Nothing leaves the LAN.
//
// Every parsing function is pure and exported for the tests; the HTTP part
// takes an injectable `fetch`, so the tests never touch the network.
// -----------------------------------------------------------------------------

// Panel generations, as Home Assistant names them (manifest `version` select).
// GATE-04 is left out: pythonegardia cannot read its mode.
export const PANEL_VERSIONS = ['GATE-01', 'GATE-02', 'GATE-03', 'WV-1716'];

// Alarm modes exposed to Gladys. These values are stored by Gladys (device
// state, scene filters, scene action fields): never rename one.
export const ALARM_MODES = {
  DISARMED: 'disarmed',
  ARMED_AWAY: 'armed_away',
  ARMED_HOME: 'armed_home',
};

export const ALARM_MODE_VALUES = Object.values(ALARM_MODES);

// What the panel reports in `mode_a1` / `mode_st`, upper-cased. The GATE-03
// labels come from pythonegardia, the others from the Home Assistant mapping.
const PANEL_MODE_TO_ALARM_MODE = {
  ARM: ALARM_MODES.ARMED_AWAY,
  'FULL ARM': ALARM_MODES.ARMED_AWAY,
  DISARM: ALARM_MODES.DISARMED,
  HOME: ALARM_MODES.ARMED_HOME,
  ARMHOME: ALARM_MODES.ARMED_HOME,
  'DAY HOME': ALARM_MODES.ARMED_HOME,
  'NIGHT HOME': ALARM_MODES.ARMED_HOME,
  'HOME ARM 1': ALARM_MODES.ARMED_HOME,
  'HOME ARM 2': ALARM_MODES.ARMED_HOME,
  'HOME ARM 3': ALARM_MODES.ARMED_HOME,
};

// `mode` value of panelCondPost, per panel generation.
const COMMAND_CODES = {
  'GATE-01': { disarmed: 4, armed_home: 1, armed_away: 0 },
  'GATE-02': { disarmed: 4, armed_home: 1, armed_away: 0 },
  'GATE-03': { disarmed: 0, armed_home: 2, armed_away: 1 },
  'WV-1716': { disarmed: 2, armed_home: 1, armed_away: 0 },
};

// Sensor kinds the integration publishes. An infrared sensor only reports a
// detection on the panels that expose it (pythonegardia reads it on the
// GATE-01/02 and WV-1716 only).
export const SENSOR_KINDS = { DOOR: 'door', MOTION: 'motion' };

const SENSOR_TYPE_TO_KIND = {
  'DOOR CONTACT': SENSOR_KINDS.DOOR,
  'IR SENSOR': SENSOR_KINDS.MOTION,
  IR: SENSOR_KINDS.MOTION,
};

// Texts the panel answers instead of a 401 when the credentials are wrong.
const UNAUTHORIZED_MESSAGES = ['Unauthorized', 'Access Denied'];

const REQUEST_TIMEOUT_MS = 5000;

/** Wrong user name or password. */
export class EgardiaAuthError extends Error {
  constructor(message = 'The panel refused the user name or password') {
    super(message);
    this.name = 'EgardiaAuthError';
    this.reason = 'auth';
  }
}

/** The panel does not answer like the configured generation. */
export class EgardiaVersionError extends Error {
  constructor(message = 'The panel does not answer like the configured version') {
    super(message);
    this.name = 'EgardiaVersionError';
    this.reason = 'version';
  }
}

/**
 * Why a panel read failed, as exposed to the scenes: 'auth', 'version' or
 * 'network' (timeout, refused connection, HTTP error...).
 */
export function errorReason(err) {
  return err?.reason === 'auth' || err?.reason === 'version' ? err.reason : 'network';
}

/**
 * Turn the panel's JavaScript-like answer into an object: drop the
 * `/*-secure-` wrapper, quote the bare keys, remove trailing commas and the
 * raw control characters some firmwares leave inside strings. Strings are
 * copied as-is, so a sensor named "Door: front, left" stays intact.
 */
export function parsePanelJson(text) {
  const body = String(text)
    .replace('/*-secure-', '')
    .replace(/\*\/\s*$/, '');
  let out = '';
  let i = 0;
  while (i < body.length) {
    const char = body[i];
    if (char === '"') {
      // Copy a whole string literal.
      out += char;
      i += 1;
      while (i < body.length && body[i] !== '"') {
        if (body[i] === '\\' && i + 1 < body.length) {
          out += body[i] + body[i + 1];
          i += 2;
        } else {
          out += body.charCodeAt(i) < 0x20 ? ' ' : body[i];
          i += 1;
        }
      }
      out += '"';
      i += 1;
    } else if (/[A-Za-z_]/.test(char)) {
      let end = i;
      while (end < body.length && /[A-Za-z0-9_]/.test(body[end])) end += 1;
      const word = body.slice(i, end);
      let next = end;
      while (next < body.length && /\s/.test(body[next])) next += 1;
      out += body[next] === ':' ? `"${word}"` : word;
      i = end;
    } else if (char === ',') {
      let next = i + 1;
      while (next < body.length && /\s/.test(body[next])) next += 1;
      if (body[next] !== '}' && body[next] !== ']') out += char;
      i += 1;
    } else {
      out += char;
      i += 1;
    }
  }
  return JSON.parse(out);
}

/**
 * Read the alarm mode of area 1 in a panelCondGet answer. Resolves one of
 * ALARM_MODES, or null when the panel reports a mode Gladys does not know.
 */
export function parseMode(text, version) {
  const key = version === 'WV-1716' ? 'mode_st' : 'mode_a1';
  const match = String(text).match(new RegExp(`"?${key}"?\\s*:\\s*"([^"]*)"`));
  if (!match) {
    throw new EgardiaVersionError(`No ${key} in the panel answer: check the panel version`);
  }
  return PANEL_MODE_TO_ALARM_MODE[match[1].trim().toUpperCase()] ?? null;
}

/**
 * Stable part of an external id built from a panel sensor id: Gladys
 * separates the parts of an external id with colons, and some panels
 * return ids such as "RF:00a1b2c3".
 */
export function sensorPlatformId(rawId) {
  return String(rawId)
    .trim()
    .replace(/[^A-Za-z0-9_.-]/g, '_');
}

/**
 * Open (1) / closed (0) state of a sensor, or null when the panel does not
 * report it (an infrared sensor on a GATE-03).
 */
function sensorState(row, version) {
  if (version === 'GATE-03') {
    const status = String(row.status ?? '')
      .trim()
      .toUpperCase();
    if (['DOOR OPEN', 'LÅS OP'].includes(status)) return 1;
    if (['DOOR CLOSE', 'LÅS'].includes(status)) return 0;
    return null;
  }
  if (row.cond === undefined || row.cond === null) return null;
  return String(row.cond).trim().length > 0 ? 1 : 0;
}

/**
 * Read the sensors of a sensorListGet / deviceListGet answer. Keeps the door
 * contacts and infrared sensors (remotes and keypads carry no state).
 * @returns {{ id: string, name: string, kind: string, state: number | null }[]}
 */
export function parseSensors(text, version) {
  if (String(text).includes('is not defined')) {
    throw new EgardiaVersionError('The panel does not know this request: check the panel version');
  }
  const data = parsePanelJson(text);
  const rows = Array.isArray(data?.senrows) ? data.senrows : [];
  const sensors = [];
  for (const row of rows) {
    const rawType = version === 'GATE-03' ? (row.type_f ?? row.type) : row.type;
    const kind =
      SENSOR_TYPE_TO_KIND[
        String(rawType ?? '')
          .trim()
          .toUpperCase()
      ];
    const rawId = ['WV-1716', 'GATE-01'].includes(version) ? (row.no ?? row.id) : row.id;
    if (!kind || rawId === undefined || rawId === null || String(rawId).trim() === '') {
      continue;
    }
    const id = sensorPlatformId(rawId);
    const name = String(row.name ?? '').trim();
    sensors.push({
      id,
      name: name || `Egardia ${kind} ${id}`,
      kind,
      state: sensorState(row, version),
    });
  }
  return sensors;
}

/**
 * Client of ONE panel, from the integration config.
 * @param {{ host: string, port: number, username: string, password: string, version: string }} config
 * @param {{ fetch?: typeof fetch }} [options] - `fetch` is injected by the tests.
 */
export function createEgardiaClient(config, { fetch: doFetch = globalThis.fetch } = {}) {
  const baseUrl = `http://${config.host}:${config.port}/action/`;
  const authorization = `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}`;

  async function request(method, action, form) {
    const response = await doFetch(baseUrl + action, {
      method,
      headers: {
        Authorization: authorization,
        ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      body: form ? new URLSearchParams(form).toString() : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const text = await response.text();
    const unauthorized =
      response.status === 401 || UNAUTHORIZED_MESSAGES.some((msg) => text.includes(msg));
    if (unauthorized) {
      return { unauthorized: true, text };
    }
    if (!response.ok) {
      throw new Error(`The panel answered HTTP ${response.status} to ${action}`);
    }
    return { unauthorized: false, text };
  }

  // The panel sometimes refuses the first request of a session: retry once,
  // like pythonegardia does, before blaming the credentials.
  async function requestWithRetry(method, action, form) {
    let result = await request(method, action, form);
    if (result.unauthorized) {
      result = await request(method, action, form);
    }
    if (result.unauthorized) {
      throw new EgardiaAuthError();
    }
    return result.text;
  }

  return {
    /** Current alarm mode (one of ALARM_MODES), or null when unknown. */
    async getMode() {
      return parseMode(await requestWithRetry('GET', 'panelCondGet'), config.version);
    },

    /** Door contacts and infrared sensors, with their state. */
    async getSensors() {
      const action = ['WV-1716', 'GATE-01'].includes(config.version)
        ? 'sensorListGet'
        : 'deviceListGet';
      return parseSensors(await requestWithRetry('GET', action), config.version);
    },

    /** Ask the panel to switch area 1 to `mode` (one of ALARM_MODES). */
    async setMode(mode) {
      const codes = COMMAND_CODES[config.version];
      if (!codes || codes[mode] === undefined) {
        throw new Error(`Unknown alarm mode "${mode}"`);
      }
      const text = await requestWithRetry('POST', 'panelCondPost', {
        area: '1',
        mode: String(codes[mode]),
      });
      // The panel answers `{ result : 1, ... }`: only kept for the logs.
      const match = text.match(/result"?\s*:\s*"?([^,"}\s]*)/);
      return match ? match[1] : null;
    },
  };
}
