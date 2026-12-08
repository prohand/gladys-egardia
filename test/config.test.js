import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, isConfigured, normalizeConfig } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values over the defaults', () => {
  const config = normalizeConfig({
    host: '192.168.1.20',
    port: 8080,
    username: 'admin',
    password: 'pw',
    version: 'GATE-03',
    poll_frequency: 60,
  });
  assert.equal(config.host, '192.168.1.20');
  assert.equal(config.port, 8080);
  assert.equal(config.version, 'GATE-03');
  assert.equal(config.poll_frequency, 60);
});

test('normalizeConfig cleans a pasted URL', () => {
  assert.equal(normalizeConfig({ host: ' http://192.168.1.20/index.html ' }).host, '192.168.1.20');
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ port: '81', poll_frequency: '45' });
  assert.equal(config.port, 81);
  assert.equal(config.poll_frequency, 45);
});

test('normalizeConfig falls back to safe values', () => {
  const config = normalizeConfig({ port: 'abc', version: 'GATE-99', poll_frequency: 1 });
  assert.equal(config.port, DEFAULT_CONFIG.port);
  assert.equal(config.version, DEFAULT_CONFIG.version);
  assert.equal(config.poll_frequency, 10, 'clamped to the minimum');
  assert.equal(normalizeConfig({ version: 'gate-02' }).version, 'GATE-02');
});

test('isConfigured needs the address and the credentials', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ host: 'h', username: 'u' })), false);
  assert.equal(isConfigured(normalizeConfig({ host: 'h', username: 'u', password: 'p' })), true);
});
