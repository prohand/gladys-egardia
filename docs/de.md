# Egardia

Schalten Sie Ihren **Egardia / Woonveilig**-Alarm von Gladys aus scharf und unscharf und überwachen Sie ihn. Die
Integration spricht direkt im Heimnetz mit der Zentrale, über ihre Weboberfläche (dasselbe lokale Protokoll wie die
Egardia-Integration von Home Assistant): keine Cloud, nichts verlässt Ihr Zuhause.

Unterstützte Zentralen: **GATE-01**, **GATE-02**, **GATE-03** und **WV-1716** (Woonveilig).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Egardia** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Geben Sie der Zentrale im Router eine **feste IP-Adresse** (DHCP-Reservierung).
2. Öffnen Sie den Reiter **Konfiguration** der Integration und füllen Sie aus:
   - **IP-Adresse der Zentrale**: z. B. `192.168.1.20`, ohne `http://`;
   - **Port**: `80`, sofern nicht geändert;
   - **Benutzername** und **Passwort**: die Zugangsdaten der Webseite der Zentrale (oft die Ihres Egardia-/
     Woonveilig-Kontos);
   - **Version der Zentrale**: das auf der Zentrale angegebene Modell. Manche GATE-02 antworten wie eine GATE-03:
     schlägt der Test mit GATE-02 fehl, versuchen Sie GATE-03;
   - **Aktualisierungsintervall**: wie oft die Zentrale gelesen wird, standardmäßig 30 Sekunden (mindestens 10).
3. Speichern Sie und klicken Sie auf **Verbindung testen**: Die Meldung zeigt den Alarmmodus und die Anzahl der
   gefundenen Sensoren.
4. Öffnen Sie den Reiter **Erkennung** und fügen Sie die Geräte hinzu.

## Geräte

- **Egardia alarm**: der Alarm selbst, mit zwei Funktionen:
  - **Alarmmodus**: eine Auswahl mit _Unscharf_, _Scharf (abwesend)_ und _Scharf (zu Hause)_;
  - **Scharf**: ein Schalter, an, wenn der Alarm scharf ist. Einschalten schaltet den Alarm scharf (abwesend),
    Ausschalten unscharf.
- **Türkontakte**: ein Gerät pro Kontakt, _offen_ / _geschlossen_.
- **Infrarot-Bewegungsmelder**: ein Gerät pro Melder, auf GATE-01, GATE-02 und WV-1716 (die GATE-03 meldet ihre
  Erkennungen nicht). Fernbedienungen und Tastaturen werden nicht veröffentlicht.

Die Zentrale wird im gewählten Intervall gelesen: Eine Änderung an der Tastatur, per Fernbedienung oder in der
Egardia-App erscheint beim nächsten Lesen in Gladys.

## Szenen und Dashboards

**Szenen-Auslöser**

- **Alarmmodus geändert**: Der Alarm wurde an der Zentrale, per Fernbedienung, Tastatur oder App scharf oder
  unscharf geschaltet. Filtern Sie nach neuem oder vorherigem Modus; die Szene erhält `mode` und `previous_mode`
  (`disarmed`, `armed_away`, `armed_home`). Eine Änderung aus Gladys löst ihn nicht aus (eine Szene kann so keine
  Schleife bilden): Nutzen Sie dafür den Gerätezustand _Alarmmodus_.
- **Sensor ausgelöst**: Ein Türkontakt wurde geöffnet oder ein Melder hat jemanden erkannt. Filtern Sie nach Sensor
  und nach dem Alarmmodus in dem Moment — _Scharf (abwesend)_ erkennt einen Einbruch. Variablen: `sensor_name`,
  `sensor_kind` (`door`, `motion`), `alarm_mode`.
- **Zentrale nicht erreichbar**: Die Zentrale antwortet nicht mehr (Netzwerk, Stromausfall) oder lehnt die
  Zugangsdaten ab. Variable: `reason` (`network`, `auth`, `version`).

**Szenen-Aktionen**

- **Egardia-Alarm scharf / unscharf schalten**: schaltet den Alarm in den gewählten Modus. Ausgabe: `mode`.
- **Egardia-Alarm auslesen**: liest die Zentrale sofort. Ausgaben: `reachable`, `mode`, `armed`,
  `active_sensors`, `error` — für die Bedingungen der nächsten Aktionen.

**Dashboard-Widget**

- **Egardia-Alarm**: Alarmmodus, Verbindung der Zentrale, offene oder aktive Sensoren und Tasten zum
  Scharfschalten (abwesend oder zu Hause) und Unscharfschalten. Das Unscharfschalten fragt vorher nach.

## Grenzen

- Die Zentrale meldet nur _scharf_, _scharf zu Hause_ und _unscharf_: Der Zustand **Alarm ausgelöst** ist über
  ihre Weboberfläche nicht verfügbar. Nutzen Sie den Auslöser **Sensor ausgelöst** mit den _Scharf_-Modi, um auf
  einen Einbruch zu reagieren.
- Der „Report-Server" von Home Assistant (die Zentrale sendet ihre Statuscodes) ist nicht verfügbar: Die
  Integration liest die Zentrale im Aktualisierungsintervall.
- Rauchmelder und andere Sensortypen werden nicht unterstützt.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder
eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-egardia/issues).
