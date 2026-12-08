# Egardia

Armez, désarmez et surveillez votre alarme **Egardia / Woonveilig** depuis Gladys. L'intégration dialogue
directement avec la centrale sur le réseau de la maison, via son interface web (le même protocole local que
l'intégration Egardia de Home Assistant) : pas de cloud, rien ne sort de chez vous.

Centrales prises en charge : **GATE-01**, **GATE-02**, **GATE-03** et **WV-1716** (Woonveilig).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Egardia** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

1. Donnez à la centrale une **adresse IP fixe** dans votre box (réservation DHCP).
2. Ouvrez l'onglet **Configuration** de l'intégration et remplissez :
   - **Adresse IP de la centrale** : par exemple `192.168.1.20`, sans `http://` ;
   - **Port** : `80` sauf si vous l'avez changé ;
   - **Nom d'utilisateur** et **Mot de passe** : ceux qui permettent de se connecter à la page web de la centrale
     (souvent ceux de votre compte Egardia / Woonveilig) ;
   - **Version de la centrale** : le modèle indiqué sur la centrale. Certaines GATE-02 répondent comme une
     GATE-03 : si le test échoue en GATE-02, essayez GATE-03 ;
   - **Intervalle de rafraîchissement** : fréquence de lecture de la centrale, 30 secondes par défaut (10 minimum).
3. Enregistrez, puis cliquez sur **Tester la connexion** : le message indique le mode de l'alarme et le nombre de
   capteurs trouvés.
4. Ouvrez l'onglet **Découverte** et ajoutez les appareils.

## Appareils

- **Egardia alarm** : l'alarme elle-même, avec deux fonctionnalités :
  - **Mode de l'alarme** : une liste avec _Désarmée_, _Armée (absence)_ et _Armée (présence)_ ;
  - **Armée** : un interrupteur, allumé quand l'alarme est armée. L'allumer arme l'alarme (absence), l'éteindre la
    désarme.
- **Contacts d'ouverture** : un appareil par contact, _ouvert_ / _fermé_.
- **Détecteurs de mouvement infrarouges** : un appareil par détecteur, sur les GATE-01, GATE-02 et WV-1716 (la
  GATE-03 ne transmet pas leurs détections). Les télécommandes et claviers ne sont pas publiés.

La centrale est lue à l'intervalle choisi : un changement fait au clavier, avec une télécommande ou dans l'appli
Egardia apparaît dans Gladys à la lecture suivante.

## Scènes et tableaux de bord

**Déclencheurs de scène**

- **Mode de l'alarme changé** : l'alarme a été armée ou désarmée depuis la centrale, une télécommande, un clavier
  ou l'appli. Filtrez sur le nouveau mode ou le mode précédent ; la scène reçoit `mode` et `previous_mode`
  (`disarmed`, `armed_away`, `armed_home`). Un changement fait depuis Gladys ne le déclenche pas (une scène ne peut
  donc pas boucler) : utilisez pour cela l'état de l'appareil _Mode de l'alarme_.
- **Capteur déclenché** : un contact s'est ouvert ou un détecteur a vu quelqu'un. Filtrez sur le capteur et sur le
  mode de l'alarme à ce moment — _Armée (absence)_ repère une intrusion. Variables : `sensor_name`, `sensor_kind`
  (`door`, `motion`), `alarm_mode`.
- **Centrale injoignable** : la centrale ne répond plus (réseau, coupure de courant) ou refuse les identifiants.
  Variable : `reason` (`network`, `auth`, `version`).

**Actions de scène**

- **Armer / désarmer l'alarme Egardia** : passe l'alarme dans le mode choisi. Sortie : `mode`.
- **Lire l'alarme Egardia** : lit la centrale maintenant. Sorties : `reachable`, `mode`, `armed`,
  `active_sensors`, `error` — à utiliser dans les conditions des actions suivantes.

**Widget de tableau de bord**

- **Alarme Egardia** : le mode de l'alarme, la connexion de la centrale, les capteurs ouverts ou en détection, et
  des boutons pour armer (absence ou présence) et désarmer. Le désarmement demande une confirmation.

## Limites

- La centrale ne transmet que _armée_, _armée présence_ et _désarmée_ : l'état **alarme déclenchée** n'est pas
  disponible dans son interface web. Utilisez le déclencheur **Capteur déclenché** avec les modes _Armée_ pour
  réagir à une intrusion.
- Le « report server » de Home Assistant (la centrale qui envoie ses codes d'état) n'est pas disponible :
  l'intégration lit la centrale à l'intervalle de rafraîchissement.
- Les détecteurs de fumée et les autres types de capteurs ne sont pas pris en charge.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com)
ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-egardia/issues).
