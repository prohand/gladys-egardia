# Egardia

Arm, disarm and watch your **Egardia / Woonveilig** alarm from Gladys. The integration talks to the panel
directly on your home network, through its web interface (the same local protocol as the Home Assistant Egardia
integration): no cloud, nothing leaves your home.

Supported panels: **GATE-01**, **GATE-02**, **GATE-03** and **WV-1716** (Woonveilig).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Egardia** and click **Install**.
3. Wait for the container to start: the integration appears in the list.

## Configuration

1. Give the panel a **fixed IP address** in your router (DHCP reservation).
2. Open the **Configuration** tab of the integration and fill in:
   - **Panel IP address**: e.g. `192.168.1.20`, without `http://`;
   - **Port**: `80` unless you changed it;
   - **User name** and **Password**: the ones you use to log in to the panel's web page (often those of your
     Egardia / Woonveilig account);
   - **Panel version**: the model written on the panel. Some GATE-02 panels answer like a GATE-03: if the test
     fails with GATE-02, try GATE-03;
   - **Refresh interval**: how often the panel is read, 30 seconds by default (10 minimum).
3. Save, then click **Test the connection**: the message shows the alarm mode and the number of sensors found.
4. Open the **Discovery** tab and add the devices.

## Devices

- **Egardia alarm**: the alarm itself, with two features:
  - **Alarm mode**: a drop-down with _Disarmed_, _Armed (away)_ and _Armed (home)_;
  - **Armed**: a switch, on when the alarm is armed. Turning it on arms the alarm (away), turning it off disarms it.
- **Door contacts**: one device per contact, _open_ / _closed_.
- **Infrared motion sensors**: one device per sensor, on the GATE-01, GATE-02 and WV-1716 (the GATE-03 does not
  report their detections). Remotes and keypads are not published.

The panel is read at the chosen interval: a change made on the keypad, a remote or the Egardia app shows up in
Gladys at the next read.

## Scenes and dashboards

**Scene triggers**

- **Alarm mode changed**: the alarm was armed or disarmed from the panel, a remote, a keypad or the app. Filter on
  the new or the previous mode; the scene receives `mode` and `previous_mode` (`disarmed`, `armed_away`,
  `armed_home`). A change made from Gladys does not fire it (so a scene cannot loop): use the device state of
  _Alarm mode_ for those.
- **Sensor activated**: a door contact opened or a motion sensor detected someone. Filter on the sensor and on the
  alarm mode at that moment — _Armed (away)_ catches an intrusion. Variables: `sensor_name`, `sensor_kind`
  (`door`, `motion`), `alarm_mode`.
- **Panel unreachable**: the panel stopped answering (network, power cut) or refused the credentials. Variable:
  `reason` (`network`, `auth`, `version`).

**Scene actions**

- **Arm / disarm the Egardia alarm**: switches the alarm to the chosen mode. Output: `mode`.
- **Read the Egardia alarm**: reads the panel now. Outputs: `reachable`, `mode`, `armed`, `active_sensors`,
  `error` — use them in the conditions of the next actions.

**Dashboard widget**

- **Egardia alarm**: the alarm mode, the panel connection, the open or detecting sensors, and buttons to arm (away
  or home) and disarm. Disarming asks for a confirmation first.

## Limits

- The panel only reports _armed_, _armed home_ and _disarmed_: the **triggered** state is not reported by its web
  interface. Use the **Sensor activated** trigger with the _Armed_ modes to react to an intrusion.
- The Home Assistant "report server" (the panel pushing its status codes) is not available: the integration reads
  the panel at the refresh interval.
- Smoke detectors and other sensor types are not supported.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue
on the [GitHub repository](https://github.com/prohand/gladys-egardia/issues).
