import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALARM_MODES,
  EgardiaAuthError,
  EgardiaVersionError,
  createEgardiaClient,
  errorReason,
  parseMode,
  parsePanelJson,
  parseSensors,
  sensorPlatformId,
} from '../src/egardia.js';

// Answers shaped like the panels' (see pythonegardia): JavaScript-like
// objects wrapped in /*-secure- ... */, keys not always quoted.
const GATE01_STATE = '/*-secure-\n{\tupdates : {\tmode_a1 : "Arm", mode_a2 : "Disarm" } }\n*/';
const GATE03_STATE = '/*-secure-\n{"updates" : {"mode_a1" : "Home Arm 1", "battery_ok" : "1"}}\n*/';
const WV_STATE = '/*-secure-\n{ updates : { mode_st : "Disarm" } }\n*/';

const GATE01_SENSORS = `/*-secure-
{	senrows : [
  { no : "1", type : "Door Contact", area : 1, zone : 1, name : "Front door, hall: left", cond : "Open", battery : "" },
  { no : "2", type : "IR Sensor", area : 1, zone : 2, name : "Living room", cond : "", battery : "" },
  { no : "3", type : "Remote Controller", area : 1, zone : 3, name : "Remote", cond : "", battery : "" },
  { no : "4", type : "Door Contact", area : 1, zone : 4, name : "", cond : "", battery : "" },
]}
*/`;

const GATE03_SENSORS = `/*-secure-
{	senrows : [
  { id : "RF:00a1", type_f : "Door Contact", name : "Garage", status : "Door Open" },
  { id : "RF:00a2", type_f : "Door Contact", name : "Back door", status : "Door Close" },
  { id : "RF:00a3", type_f : "IR", name : "Corridor", status : "" },
  { id : "RF:00a4", type_f : "Keypad", name : "Keypad", status : "" }
]}
*/`;

test('parsePanelJson quotes bare keys and keeps strings intact', () => {
  const data = parsePanelJson('/*-secure- { a : "x: y, z", b : [1, 2,], c : true, } */');
  assert.deepEqual(data, { a: 'x: y, z', b: [1, 2], c: true });
});

test('parsePanelJson replaces raw control characters inside strings', () => {
  assert.deepEqual(parsePanelJson('{ name : "Front\tdoor" }'), { name: 'Front door' });
});

test('parseMode maps the panel modes of every generation', () => {
  assert.equal(parseMode(GATE01_STATE, 'GATE-01'), ALARM_MODES.ARMED_AWAY);
  assert.equal(parseMode(GATE01_STATE, 'GATE-02'), ALARM_MODES.ARMED_AWAY);
  assert.equal(parseMode(GATE03_STATE, 'GATE-03'), ALARM_MODES.ARMED_HOME);
  assert.equal(parseMode(WV_STATE, 'WV-1716'), ALARM_MODES.DISARMED);
  assert.equal(parseMode('{ mode_a1 : "Full Arm" }', 'GATE-03'), ALARM_MODES.ARMED_AWAY);
  assert.equal(parseMode('{ mode_a1 : "Night Home" }', 'GATE-01'), ALARM_MODES.ARMED_HOME);
});

test('parseMode returns null for a mode Gladys does not know', () => {
  assert.equal(parseMode('{ mode_a1 : "Panic" }', 'GATE-01'), null);
});

test('parseMode blames the version when the answer has no mode', () => {
  assert.throws(() => parseMode(WV_STATE, 'GATE-01'), EgardiaVersionError);
});

test('parseSensors keeps door contacts and infrared sensors (GATE-01)', () => {
  const sensors = parseSensors(GATE01_SENSORS, 'GATE-01');
  assert.deepEqual(sensors, [
    { id: '1', name: 'Front door, hall: left', kind: 'door', state: 1 },
    { id: '2', name: 'Living room', kind: 'motion', state: 0 },
    { id: '4', name: 'Egardia door 4', kind: 'door', state: 0 },
  ]);
});

test('parseSensors reads the GATE-03 status and sanitizes the ids', () => {
  const sensors = parseSensors(GATE03_SENSORS, 'GATE-03');
  assert.deepEqual(sensors, [
    { id: 'RF_00a1', name: 'Garage', kind: 'door', state: 1 },
    { id: 'RF_00a2', name: 'Back door', kind: 'door', state: 0 },
    // A GATE-03 does not report the infrared sensors' detections.
    { id: 'RF_00a3', name: 'Corridor', kind: 'motion', state: null },
  ]);
});

test('parseSensors blames the version on an unknown request', () => {
  assert.throws(() => parseSensors('deviceListGet is not defined', 'GATE-02'), EgardiaVersionError);
});

test('sensorPlatformId never contains the external id separator', () => {
  assert.equal(sensorPlatformId(' RF:12 34 '), 'RF_12_34');
  assert.equal(sensorPlatformId(7), '7');
});

test('errorReason tells the failures apart', () => {
  assert.equal(errorReason(new EgardiaAuthError()), 'auth');
  assert.equal(errorReason(new EgardiaVersionError()), 'version');
  assert.equal(errorReason(new Error('ECONNREFUSED')), 'network');
});

// A fake `fetch`: records the requests, answers from a route table.
function fakeFetch(routes) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, ...init });
    const route = routes[new URL(url).pathname];
    const answer = typeof route === 'function' ? route(calls.length) : route;
    const { status = 200, body = '' } = answer ?? { status: 404 };
    return { status, ok: status >= 200 && status < 300, text: async () => body };
  };
  return { fetch, calls };
}

const CONFIG = {
  host: '192.168.1.20',
  port: 80,
  username: 'admin',
  password: 's3cret',
  version: 'GATE-01',
};

test('the client reads the mode with Basic authentication', async () => {
  const { fetch, calls } = fakeFetch({ '/action/panelCondGet': { body: GATE01_STATE } });
  const client = createEgardiaClient(CONFIG, { fetch });
  assert.equal(await client.getMode(), ALARM_MODES.ARMED_AWAY);
  assert.equal(calls[0].url, 'http://192.168.1.20:80/action/panelCondGet');
  assert.equal(calls[0].method, 'GET');
  const expected = `Basic ${Buffer.from('admin:s3cret').toString('base64')}`;
  assert.equal(calls[0].headers.Authorization, expected);
});

test('the client reads the sensors from the request of the generation', async () => {
  const { fetch, calls } = fakeFetch({ '/action/deviceListGet': { body: GATE03_SENSORS } });
  const client = createEgardiaClient({ ...CONFIG, version: 'GATE-03' }, { fetch });
  assert.equal((await client.getSensors()).length, 3);
  assert.match(calls[0].url, /deviceListGet$/);
});

test('the client sends the mode code of the generation', async () => {
  const cases = [
    ['GATE-01', 'disarmed', '4'],
    ['GATE-02', 'armed_home', '1'],
    ['GATE-03', 'armed_away', '1'],
    ['GATE-03', 'disarmed', '0'],
    ['GATE-03', 'armed_home', '2'],
    ['WV-1716', 'disarmed', '2'],
    ['WV-1716', 'armed_away', '0'],
  ];
  for (const [version, mode, code] of cases) {
    const { fetch, calls } = fakeFetch({ '/action/panelCondPost': { body: '{ result : 1 }' } });
    const client = createEgardiaClient({ ...CONFIG, version }, { fetch });
    assert.equal(await client.setMode(mode), '1');
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].body, `area=1&mode=${code}`, `${version} ${mode}`);
  }
});

test('the client refuses an unknown mode without calling the panel', async () => {
  const { fetch, calls } = fakeFetch({});
  const client = createEgardiaClient(CONFIG, { fetch });
  await assert.rejects(client.setMode('panic'), /Unknown alarm mode/);
  assert.equal(calls.length, 0);
});

test('the client retries once, then reports refused credentials', async () => {
  const { fetch, calls } = fakeFetch({
    '/action/panelCondGet': (n) => (n === 1 ? { body: 'Access Denied' } : { body: GATE01_STATE }),
  });
  const client = createEgardiaClient(CONFIG, { fetch });
  assert.equal(await client.getMode(), ALARM_MODES.ARMED_AWAY, 'the retry succeeds');
  assert.equal(calls.length, 2);

  const refused = fakeFetch({ '/action/panelCondGet': { status: 401, body: 'Unauthorized' } });
  const denied = createEgardiaClient(CONFIG, { fetch: refused.fetch });
  await assert.rejects(denied.getMode(), EgardiaAuthError);
});

test('the client reports an HTTP error', async () => {
  const { fetch } = fakeFetch({ '/action/panelCondGet': { status: 500, body: 'oops' } });
  await assert.rejects(createEgardiaClient(CONFIG, { fetch }).getMode(), /HTTP 500/);
});
