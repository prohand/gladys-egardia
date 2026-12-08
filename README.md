# Egardia

Arm, disarm and watch an **Egardia / Woonveilig** alarm (GATE-01, GATE-02, GATE-03, WV-1716) from Gladys, over
the local network: the panel's web interface, the same protocol as the Home Assistant Egardia integration
(`pythonegardia`).

_Armez, désarmez et surveillez une alarme Egardia / Woonveilig depuis Gladys, en local._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-egardia/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Egardia** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Architecture

```
index.js               SDK wiring only
src/egardia.js         local HTTP client of the panel (parsing + commands)
src/controller.js      reading loop, states, scene triggers, commands
src/devices/           alarm panel and sensor device payloads
src/actions.js         Configuration screen action (test_connection)
src/scenes.js          scene actions (set_alarm_mode, refresh_status)
src/widgets.js         dashboard widget (alarm_status)
```

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-egardia · Open in a codespace: https://codespaces.new/prohand/gladys-egardia

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-egardia:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
