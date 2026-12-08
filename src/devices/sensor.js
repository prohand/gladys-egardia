// -----------------------------------------------------------------------------
// Device type: SENSOR of the panel (door contact or infrared motion sensor).
//
// One Gladys device per sensor the panel lists, keyed on the id the panel
// gives it. Remotes and keypads carry no state and are not published.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { SENSOR_KINDS } from '../egardia.js';

const DEVICE_TYPE = 'sensor';

const KIND_FEATURES = {
  [SENSOR_KINDS.DOOR]: {
    key: 'opening',
    name: 'Opening',
    category: DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
  },
  [SENSOR_KINDS.MOTION]: {
    key: 'motion',
    name: 'Motion',
    category: DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
  },
};

export function sensorIds(gladys, sensor) {
  return gladys.externalIds(DEVICE_TYPE, sensor.id);
}

export function sensorFeatureExternalId(gladys, sensor) {
  return sensorIds(gladys, sensor).feature(KIND_FEATURES[sensor.kind].key);
}

export function buildSensorDevice(gladys, sensor) {
  const ids = sensorIds(gladys, sensor);
  const feature = KIND_FEATURES[sensor.kind];
  return {
    name: sensor.name,
    external_id: ids.device,
    should_poll: false,
    features: [
      {
        name: feature.name,
        external_id: ids.feature(feature.key),
        category: feature.category,
        type: feature.type,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}
