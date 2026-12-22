# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.2.0] - 2026-12-20

### Changed

- Declared the countries where Egardia / Woonveilig is sold (`countries`: NL,
  BE, LU, DE, AT, CH, FR): the Gladys catalog of an instance located elsewhere
  no longer lists it in its browse views (the search still finds it). Requires
  Gladys 5.3.0 or later.

## [1.1.0] - 2026-12-08

### Added

- First version of the Egardia integration, created from the Gladys JavaScript template.
- Local connection to the Egardia / Woonveilig panel (GATE-01, GATE-02, GATE-03, WV-1716) through its web
  interface: address, port, credentials, panel version and refresh interval in the configuration.
- "Egardia alarm" device: alarm mode (disarmed, armed away, armed home) and an "Armed" switch, both controllable.
- One device per door contact (opening) and per infrared sensor (motion) of the panel.
- "Test the connection" action in the Configuration screen.
- Scene triggers: alarm mode changed, sensor activated, panel unreachable.
- Scene actions: arm / disarm the alarm, read the alarm.
- "Egardia alarm" dashboard widget: mode, panel connection, active sensors, arm and disarm buttons.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- The template's demo devices, weather example (Open-Meteo) and their manifest entries.

[Unreleased]: https://github.com/prohand/gladys-egardia/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/prohand/gladys-egardia/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/prohand/gladys-egardia/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/prohand/gladys-egardia/releases/tag/v1.1.0
