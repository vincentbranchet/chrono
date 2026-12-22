# Chrono – Spécifications (V1)

Minuteur d'entraînement sportif : application web installable (PWA), servie par le Raspberry Pi 5
« home » qui héberge déjà Bibli, et utilisable ensuite partout, sans réseau.

## 1. Objectif

Mesurer le temps pendant une séance de sport : une durée seule, ou une série de durées enchaînées
(travail, repos, exercices…), enregistrée pour être relancée en deux appuis. Le téléphone est posé
à quelques mètres : l'affichage doit se lire de loin, et des signaux sonores annoncent la fin de chaque
durée, sans couper la musique qui joue sur le téléphone.

## 2. Périmètre

**Inclus**

- Minuteur simple : saisir une durée, démarrer.
- Séries : créer, modifier, dupliquer, supprimer, lancer.
- Signaux sonores aux 3 dernières secondes et à la fin de chaque durée.
- Écran maintenu allumé pendant l'exécution.
- Fonctionnement entièrement hors-ligne une fois l'application installée.
- Export et import des séries dans un fichier.

**Exclus**

- Comptes, identification, partage, synchronisation entre appareils.
- Serveur applicatif et base de données côté serveur : toutes les données restent sur le téléphone.
- Chronomètre (temps qui monte), historique des séances, statistiques.
- Voix de synthèse ou enregistrée, vibrations.
- Fonctionnement quand l'application est en arrière-plan ou l'écran verrouillé (voir 6.5).

## 3. Appareils visés

| Plateforme | Navigateur | Version minimale | Raison |
| --- | --- | --- | --- |
| iPhone | Safari, app installée sur l'écran d'accueil | iOS 18.4 | Le maintien de l'écran allumé (Wake Lock) ne fonctionne dans une app de l'écran d'accueil que depuis iOS 18.4. |
| Android | Chrome, app installée | Chrome récent | Wake Lock et Web Audio disponibles. |

Les ordinateurs ne sont pas une cible, mais l'application doit y rester utilisable (pratique pour
saisir des séries et pour le développement).

## 4. Fonctionnalités

### 4.1 Accueil

- **Minuteur simple** en haut : sélecteur minutes / secondes et bouton « Démarrer ». La dernière durée
  utilisée est pré-remplie.
- **Liste des séries enregistrées**, avec pour chacune son nom, sa durée totale et le nombre d'étapes.
  Un appui sur une série la lance directement, et un bouton secondaire ouvre l'éditeur.
- Bouton **« Nouvelle série »**, qui ouvre l'éditeur sur une série vide.
- Accès aux **Réglages**.

### 4.2 Séries

Une série contient :

- un **nom** ;
- une **préparation** : compte à rebours avant la première étape, pour se mettre en place
  (0 à 60 s, valeur par défaut reprise des Réglages) ;
- une liste ordonnée d'**éléments**, chacun étant :
  - une **étape** : un nom (facultatif, ex. « Gainage », « Repos ») et soit une durée (1 s à 99 min 59 s),
    soit « en attente » (sans durée : la série attend un appui pour continuer), et une **couleur**
    (facultative) pour ses chiffres, au choix parmi blanc, vert, citron vert, turquoise, rose et
    lilas. Blanc par défaut. Chaque couleur reste nettement distincte du bleu de la préparation, du
    rouge des 3 dernières secondes et du jaune de l'attente. Une étape en attente n'affiche pas de
    chiffres : sa couleur n'est pas proposée ;
  - un **bloc** : une liste d'étapes répétée N fois (2 à 99). Un bloc ne contient pas d'autre bloc.

Exemple : préparation 10 s, « Échauffement » 5 min, bloc × 8 [« Travail » 30 s, « Repos » 10 s],
« Étirements » en attente.

L'éditeur permet d'ajouter, supprimer, réordonner et modifier les éléments, et affiche la durée totale
(hors étapes en attente). Une série peut être dupliquée. La suppression demande une confirmation.

**Enregistrer est toujours une action volontaire.** Rien n'est enregistré automatiquement :

- Une série créée dans l'éditeur n'existe qu'en mémoire tant que l'utilisateur n'a pas appuyé sur
  « Enregistrer ». Il peut la lancer sans l'enregistrer.
- Les modifications d'une série enregistrée ne sont appliquées qu'à l'appui sur « Enregistrer ».
  L'éditeur peut lancer la version modifiée sans l'enregistrer.
- Quitter l'éditeur avec des changements non enregistrés demande une confirmation (« Abandonner les
  modifications ? »).
- Un brouillon non enregistré est perdu si l'application est fermée.
- Dupliquer une série ouvre la copie dans l'éditeur, sans l'enregistrer.

### 4.3 Exécution

L'écran d'exécution est le même pour le minuteur simple (une seule étape) et pour une série.

**Affichage, lisible de loin**

- Temps restant de l'étape en cours, au format `m:ss` (ou `ss` sous une minute), **aussi grand que
  l'écran le permet**, en chiffres à chasse fixe pour qu'ils ne bougent pas.
- Nom de l'étape en cours, en grand.
- En plus petit : l'étape suivante, la répétition en cours d'un bloc (« 3 / 8 ») et la progression
  dans la série.
- Thème sombre à fort contraste. La couleur du fond ou des chiffres distingue les états : préparation,
  étape en cours (couleur de l'étape, blanc pour le minuteur simple), 3 dernières secondes, en attente,
  pause.
- Portrait et paysage, avec une mise en page adaptée à chacun. En paysage, les chiffres occupent
  presque toute la largeur.

**Commandes**

- **Pause / reprise** : un gros bouton.
- **Arrêter** : visible uniquement en pause, pour éviter un arrêt accidentel pendant l'effort.
- **Étape en attente** : un appui n'importe où sur l'écran passe à l'étape suivante.
- Pas de commande pour passer une étape, revenir en arrière ou ajouter du temps en V1.

**Enchaînement**

- Les étapes s'enchaînent automatiquement, et la préparation précède la première.
- À la fin de la série, un écran « Terminé » affiche la durée totale écoulée, avec les boutons
  « Relancer » et « Accueil ». Si la série lancée n'était pas enregistrée, un bouton « Retour à
  l'éditeur » permet de l'enregistrer.

### 4.4 Signaux sonores

- **3 bips courts** à 3, 2 et 1 seconde(s) de la fin de chaque étape minutée (et de la préparation).
  Une étape de moins de 3 secondes n'a que les bips restants.
- **1 bip long** à la fin de chaque étape, à l'instant exact où elle se termine.
- Un son distinct (par exemple deux bips longs) à la fin de la série.
- Les sons **se mélangent à la musique** jouée par une autre application, sans la mettre en pause ni
  en baisser le volume.
- Sur iPhone, ils suivent le bouton silencieux : en mode silencieux, ils ne sont pas joués. L'écran
  d'exécution le rappelle discrètement la première fois.
- Les sons sont générés ou stockés localement (aucun téléchargement pendant la séance).

### 4.5 Écran allumé

Pendant l'exécution, y compris en pause, l'écran ne se met pas en veille. Le verrou est libéré en
quittant l'écran d'exécution. Si le système le relâche (passage en arrière-plan), il est repris au
retour au premier plan. Si le navigateur ne permet pas de le maintenir, un message prévient
l'utilisateur.

### 4.6 Réglages

- Préparation par défaut des nouvelles séries et du minuteur simple (défaut : 10 s).
- Volume des signaux (relatif au volume du téléphone) et bouton « Tester le son ».
- **Exporter** les séries dans un fichier JSON (`chrono-series-AAAAMMJJ.json`).
- **Importer** un fichier : les séries importées sont **ajoutées** (renommées « (2) » en cas de nom en
  double), jamais substituées aux séries existantes. Un fichier invalide est refusé avec un message
  clair, sans rien modifier. Une étape sans couleur (ancien export) est importée en blanc.
- Version en service (« version 1.0.0 (a1b2c3d) »).

## 5. Données

- Stockage local du navigateur (`localStorage`, quelques Ko), avec un numéro de version du format
  pour faire évoluer les données sans les perdre.
- Demande de stockage persistant (`navigator.storage.persist()`) au premier enregistrement.
- Sur iPhone, l'app de l'écran d'accueil a son propre stockage, distinct de Safari : les séries
  saisies dans Safari ne s'y retrouvent pas. L'export / import sert de passerelle.
- Le format du fichier d'export est le format de stockage, avec son numéro de version.

## 6. Exigences techniques

### 6.1 Stack

Celle du frontend de Bibli : **Svelte 5 + Vite + vite-plugin-pwa**, tests **vitest**, Node 22.
Pas de backend.

### 6.2 Conventions de code

Tout ce qui est dans le code est **en anglais** : noms de fichiers et de dossiers, variables,
fonctions, composants, classes CSS, clés de stockage et du fichier d'export, commentaires, messages
de commit. Seul ce que voit l'utilisateur est en français : textes de l'interface, et messages
affichés par les scripts de déploiement.

### 6.3 Précision du temps

- Le temps restant est calculé à partir de l'horloge (`performance.now()`), jamais en décrémentant
  un compteur à chaque tic : aucune dérive, même si l'affichage saute des images.
- Les sons sont **programmés à l'avance sur l'horloge Web Audio** (`AudioContext.currentTime`) pour
  tomber à l'instant exact, indépendamment du rafraîchissement de l'écran.
- La pause fige le temps restant, et la reprise reprogramme les sons.

### 6.4 Son sans couper la musique

- Web Audio uniquement (pas d'élément `<audio>`, qui prend la main sur la lecture des médias).
- iPhone : `navigator.audioSession.type = 'ambient'` (Safari 17+), qui mélange les sons à la musique
  et respecte le bouton silencieux.
- Android : Web Audio ne demande pas la priorité audio et se mélange à la musique. **À vérifier sur
  appareil réel**.
- L'`AudioContext` est créé ou réactivé au premier appui (« Démarrer »), et réactivé au retour au
  premier plan.
- Pas de session média (`MediaSession`) : Chrono ne doit pas apparaître comme lecteur dans le centre
  de contrôle.

### 6.5 Limite : arrière-plan

Si l'utilisateur quitte Chrono (pour changer de morceau dans l'app de musique, par exemple), le
navigateur suspend l'application : les sons ne sont plus garantis. Au retour, le temps affiché est
juste (calculé sur l'horloge), et une étape terminée entre-temps est rattrapée sans rejouer ses sons.
Pour changer de musique, il faut passer par le centre de contrôle ou l'écran verrouillé, sans quitter
Chrono. Pas de maintien en vie par une vidéo cachée, qui couperait la musique.

### 6.6 PWA et hors-ligne

- Manifeste : nom « Chrono », `display: standalone`, orientation libre, icônes 192 / 512 / maskable
  et icône Apple.
- Service worker (Workbox) qui met en cache tous les fichiers de l'application : elle démarre et
  fonctionne sans réseau.
- Mise à jour automatique (`autoUpdate`) au prochain lancement sur le Wi-Fi de la maison. Elle n'est
  jamais appliquée pendant une exécution.
- HTTPS obligatoire (service worker, Wake Lock) : il est fourni par le socle (6.7).

### 6.7 Hébergement sur le Raspberry

On réutilise le **socle** de Bibli : Caddy, son autorité de certification locale (le certificat est
déjà installé sur les appareils), le réseau Docker `socle`, Avahi et les journaux plafonnés.

- **Adresse** : `https://chrono.local`, alias mDNS publié par un service systemd `chrono-alias`
  (copie de `biblio-alias`). Adresse de secours : `https://home.local:8444`.
- **Service** : pas de conteneur propre. Le Caddy du socle sert directement les fichiers statiques
  (`file_server`). Le site est dans `~/www/chrono` sur le Raspberry.
- **En-têtes** : `index.html`, `sw.js` et le manifeste en `Cache-Control: no-cache`, les fichiers
  à empreinte (`/assets/*`) en `immutable` sur un an.

**Évolution du socle (une seule fois, dans le dépôt bibli)**

Le socle est aujourd'hui décrit dans `bibli/deploy/socle`. Pour que chaque application gère sa
propre configuration sans modifier Bibli :

1. Le `Caddyfile` se termine par `import /etc/caddy/sites/*.caddy`.
2. `socle/docker-compose.yml` monte `./sites` → `/etc/caddy/sites` (lecture seule), et `~/www` →
   `/srv/www` (lecture seule), et publie le port `8444`.
3. La page `http://home.local` ajoute un lien vers Chrono.
4. Plus tard, Bibli pourra migrer son propre bloc dans `sites/bibli.caddy`. Ce n'est pas requis pour
   Chrono.

Chrono fournit alors `deploy/chrono.caddy` (blocs `chrono.local` et `home.local:8444`), copié dans
`~/socle/sites/`, puis Caddy est rechargé (`docker exec caddy caddy reload --config
/etc/caddy/Caddyfile`).

**Arborescence sur le Raspberry**

```
~/socle/sites/chrono.caddy
~/chrono/update.sh, chrono-alias.service   script de mise à jour, service de l'alias mDNS
~/www/chrono -> chrono-releases/sha-xxxxxxx   lien symbolique relatif vers la version en service
~/www/chrono-releases/sha-xxxxxxx/         une version par dossier, les 5 dernières sont conservées
```

### 6.8 Intégration continue et déploiement

Même principe que Bibli : le Raspberry ne reçoit ni le code source ni de quoi le compiler, et le
déploiement reste manuel, lancé depuis le PC.

- **Dépôt** : `github.com/vincentbranchet/chrono`, **public**. Les minutes Actions sont gratuites, et
  le dépôt ne contient aucun secret.
- **CI** (`.github/workflows/ci.yml`, runner `ubuntu-24.04-arm`) à chaque push sur `main` : `npm ci`,
  `npm test`, `npm run build` (commit court injecté pour l'affichage de la version), puis publication de
  `chrono-sha-xxxxxxx.tar.gz` comme **release GitHub** étiquetée `sha-xxxxxxx`. Les 10 releases les
  plus récentes sont conservées.
- **`deploy/deploy.ps1`** (sur le modèle de Bibli) : vérifie que `HEAD` est `origin/main`, puis
  demande au Raspberry d'exécuter `update.sh sha-xxxxxxx`. Avec `-Config`, il copie aussi
  `chrono.caddy` et `chrono-alias.service`, puis recharge Caddy. Avec `-Version`, il revient à une
  version précédente. `-User` précise le compte SSH. Compte SSH : `CHRONO_SSH_USER`, sinon `BIBLI_SSH_USER`.
- **`deploy/update.sh`** (sur le Raspberry) : télécharge l'archive de la release (publique,
  sans jeton), l'extrait dans `~/www/chrono-releases/sha-xxxxxxx`, remplace le lien `~/www/chrono` (de façon
  atomique), vérifie que `https://chrono.local` répond, puis supprime les versions au-delà des 5 plus
  récentes. Si le téléchargement échoue, rien ne change.

## 7. Tests et critères d'acceptation

**Tests automatisés (vitest)**

- Déroulé d'une série, blocs dépliés compris : ordre des étapes, répétitions, durée totale.
- Moteur de temps : temps restant, pause / reprise, instants des bips (3, 2, 1 et fin), étape de moins
  de 3 s, rattrapage après une suspension.
- Éditeur : un brouillon n'est jamais écrit dans le stockage sans enregistrement explicite.
- Stockage : migration de format, export / import (fichier valide, invalide, noms en double).

**Recette manuelle, sur iPhone et sur Android, app installée**

1. Avec de la musique en cours dans une autre application, lancer une série : les bips s'entendent
   par-dessus, et la musique ne s'arrête ni ne baisse.
2. Laisser tourner une série de 10 min sans toucher le téléphone : l'écran reste allumé.
3. À 3 m, le temps restant se lit sans effort, en portrait comme en paysage.
4. Mode avion, application fermée puis rouverte : elle démarre et les séries sont là.
5. Pause, puis reprise : le temps reprend exactement où il était. L'arrêt n'est possible qu'en pause.
6. Dérive inférieure à 0,5 s sur une série de 30 min.
7. Exporter sur un téléphone, importer sur l'autre : séries identiques.

## 8. Décisions

| N° | Décision |
| --- | --- |
| C1 | PWA sans backend : toutes les données restent sur le téléphone. |
| C2 | iPhone (iOS 18.4+) et Android, avec l'app installée sur l'écran d'accueil. |
| C3 | Les sons se mélangent à la musique sans la baisser. Sur iPhone, ils suivent le bouton silencieux. |
| C4 | Signaux : 3 bips courts puis 1 bip long, sans voix. |
| C5 | Séries : étapes nommées, blocs répétés (un seul niveau), préparation, étapes en attente. |
| C6 | Commandes pendant l'exécution : pause / reprise seulement, et arrêt depuis la pause. |
| C7 | Export / import JSON par ajout, jamais par remplacement. |
| C8 | Hors-ligne partout une fois l'application installée. |
| C9 | Adresse `chrono.local`, secours `home.local:8444`, certificat du socle existant. |
| C10 | Fichiers statiques servis par le Caddy du socle, sans conteneur propre. |
| C11 | Socle ouvert aux autres applications : une configuration par application dans `~/socle/sites/*.caddy`, modification unique dans le dépôt bibli. |
| C12 | Dépôt public. Versions publiées en releases GitHub, déployées par `deploy.ps1`. |
| C13 | Enregistrer une série est toujours une action volontaire : aucun enregistrement automatique. |
| C14 | Code entièrement en anglais. Interface et messages des scripts en français. |

## 9. Points ouverts

- Mélange des sons avec la musique sur Android : à confirmer sur appareil (recette 1), avant de
  développer le reste de l'écran d'exécution.
- Choix exact des sons (fréquence, durée) : à régler en recette, à distance réelle.
- Icône de l'application.
