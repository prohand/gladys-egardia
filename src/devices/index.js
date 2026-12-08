// -----------------------------------------------------------------------------
// Device registry: the alarm panel and one device per sensor of the panel.
// -----------------------------------------------------------------------------

import { buildPanelDevice } from './alarmPanel.js';
import { buildSensorDevice } from './sensor.js';

/**
 * Build the discovery payload for Gladys: the panel, then its sensors.
 * @param {object} gladys - SDK client.
 * @param {{ id: string, name: string, kind: string }[]} sensors - Sensors read on the panel.
 */
export function buildDiscoveredDevices(gladys, sensors = []) {
  return [buildPanelDevice(gladys), ...sensors.map((sensor) => buildSensorDevice(gladys, sensor))];
}
