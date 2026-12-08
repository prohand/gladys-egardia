# Egardia

Arme, desarme y vigile su alarma **Egardia / Woonveilig** desde Gladys. La integración se comunica directamente
con la central en la red de su casa, a través de su interfaz web (el mismo protocolo local que la integración
Egardia de Home Assistant): sin nube, nada sale de su casa.

Centrales compatibles: **GATE-01**, **GATE-02**, **GATE-03** y **WV-1716** (Woonveilig).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Egardia** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Asigne a la central una **dirección IP fija** en su router (reserva DHCP).
2. Abra la pestaña **Configuración** de la integración y rellene:
   - **Dirección IP de la central**: por ejemplo `192.168.1.20`, sin `http://`;
   - **Puerto**: `80` salvo que lo haya cambiado;
   - **Usuario** y **Contraseña**: los que usa para entrar en la página web de la central (a menudo los de su
     cuenta Egardia / Woonveilig);
   - **Versión de la central**: el modelo indicado en la central. Algunas GATE-02 responden como una GATE-03: si la
     prueba falla con GATE-02, pruebe GATE-03;
   - **Intervalo de actualización**: frecuencia de lectura de la central, 30 segundos por defecto (mínimo 10).
3. Guarde y haga clic en **Probar la conexión**: el mensaje muestra el modo de la alarma y el número de sensores
   encontrados.
4. Abra la pestaña **Descubrimiento** y añada los dispositivos.

## Dispositivos

- **Egardia alarm**: la alarma en sí, con dos funciones:
  - **Modo de la alarma**: una lista con _Desarmada_, _Armada (ausente)_ y _Armada (en casa)_;
  - **Armada**: un interruptor, encendido cuando la alarma está armada. Encenderlo arma la alarma (ausente),
    apagarlo la desarma.
- **Contactos de puerta**: un dispositivo por contacto, _abierto_ / _cerrado_.
- **Detectores de movimiento infrarrojos**: un dispositivo por detector, en las GATE-01, GATE-02 y WV-1716 (la
  GATE-03 no transmite sus detecciones). Los mandos y teclados no se publican.

La central se lee en el intervalo elegido: un cambio hecho en el teclado, con un mando o en la app Egardia aparece
en Gladys en la lectura siguiente.

## Escenas y paneles

**Disparadores de escena**

- **Modo de la alarma cambiado**: la alarma se armó o desarmó desde la central, un mando, un teclado o la app.
  Filtre por el modo nuevo o el anterior; la escena recibe `mode` y `previous_mode` (`disarmed`, `armed_away`,
  `armed_home`). Un cambio hecho desde Gladys no lo dispara (así una escena no puede entrar en bucle): use para ello
  el estado del dispositivo _Modo de la alarma_.
- **Sensor activado**: un contacto se abrió o un detector vio a alguien. Filtre por el sensor y por el modo de la
  alarma en ese momento — _Armada (ausente)_ detecta una intrusión. Variables: `sensor_name`, `sensor_kind`
  (`door`, `motion`), `alarm_mode`.
- **Central inaccesible**: la central dejó de responder (red, corte de luz) o rechaza las credenciales. Variable:
  `reason` (`network`, `auth`, `version`).

**Acciones de escena**

- **Armar / desarmar la alarma Egardia**: pasa la alarma al modo elegido. Salida: `mode`.
- **Leer la alarma Egardia**: lee la central ahora. Salidas: `reachable`, `mode`, `armed`, `active_sensors`,
  `error` — para las condiciones de las acciones siguientes.

**Widget del panel**

- **Alarma Egardia**: el modo de la alarma, la conexión de la central, los sensores abiertos o detectando, y
  botones para armar (ausente o en casa) y desarmar. El desarmado pide una confirmación.

## Límites

- La central solo transmite _armada_, _armada en casa_ y _desarmada_: el estado **alarma disparada** no está
  disponible en su interfaz web. Use el disparador **Sensor activado** con los modos _Armada_ para reaccionar a una
  intrusión.
- El «report server» de Home Assistant (la central que envía sus códigos de estado) no está disponible: la
  integración lee la central en el intervalo de actualización.
- Los detectores de humo y otros tipos de sensores no son compatibles.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o
abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-egardia/issues).
