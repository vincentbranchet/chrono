# Chrono – minuteur d'entraînement

Application web installable (PWA) pour mesurer le temps pendant le sport : une durée seule, ou des
séries de durées enregistrées pour être relancées facilement. Gros affichage lisible de loin, bips
aux 3 dernières secondes qui se mélangent à la musique, écran maintenu allumé. Conforme à
[SPECIFICATIONS.md](SPECIFICATIONS.md).

- **Adresse** : `https://chrono.local` (secours : `https://home.local:8444`)
- **Hébergement** : le Raspberry « home » de Bibli. Chrono réutilise son socle (Caddy, certificat local).
- **Données** : uniquement sur le téléphone. Aucun compte, aucun serveur applicatif.
- **Hors-ligne** : une fois installée, l'application fonctionne partout, sans réseau.

## Organisation du dépôt

```
src/                  PWA Svelte 5 + Vite
  lib/                moteur de temps, séries, stockage, son, écran allumé
  views/              accueil, éditeur, exécution, réglages
  components/         saisie de durée, ligne d'étape
tests/                tests vitest
public/               favicon et icônes (générées par npm run icons)
scripts/              génération des icônes
.github/workflows/    CI : tests, build, publication d'une release GitHub
deploy/
  deploy.ps1          déploiement depuis le PC
  update.sh           copié dans ~/chrono, installe une version sur le Raspberry
  chrono.caddy        copié dans ~/socle/sites : configuration Caddy de Chrono
  chrono-alias.service  publication du nom chrono.local
```

## Principe du déploiement

Le Raspberry ne reçoit ni le code source ni de quoi le compiler. À chaque push sur `main`, GitHub
Actions lance les tests, compile le site et le publie en **release GitHub** `sha-<commit>` (archive
`chrono-sha-<commit>.tar.gz`). Les 10 releases les plus récentes sont conservées. Le dépôt est
public : les minutes Actions sont gratuites et le Raspberry télécharge les releases sans jeton.

Pas de conteneur pour Chrono : le Caddy du socle sert directement les fichiers.

```
~/socle/sites/chrono.caddy                configuration Caddy de Chrono
~/chrono/                                 update.sh, chrono-alias.service
~/www/chrono -> chrono-releases/sha-…     version en service (lien symbolique)
~/www/chrono-releases/                    les 5 dernières versions installées
```

## Installation

### Prérequis

- Bibli installé sur le Raspberry (socle Caddy en service, certificat racine installé sur les
  appareils) et l'accès SSH depuis le PC décrit dans son README.
- **Socle à jour** : il doit charger `~/socle/sites/*.caddy`, servir `~/www` et publier le port
  8444. Ce sont les modifications de la branche `socle-sites` du dépôt bibli. Une fois cette branche
  fusionnée dans `main` et poussée, depuis le dossier de bibli :

  ```powershell
  .\deploy\deploy.ps1 -Configuration
  ```

### 1. Compte SSH (facultatif)

`deploy.ps1` utilise le compte de `BIBLI_SSH_USER`, déjà défini pour Bibli. Pour un autre compte :
`[Environment]::SetEnvironmentVariable('CHRONO_SSH_USER', '<utilisateur>', 'User')`, ou `-User`.

### 2. Premier déploiement

Vérifier dans l'onglet Actions du dépôt que le dernier build de `main` a réussi, puis, depuis le
dossier du dépôt sur le PC :

```powershell
.\deploy\deploy.ps1 -Config
```

Le script copie la configuration, recharge Caddy, puis installe la version du commit courant. Il
s'arrête en erreur si `https://chrono.local` ne sert pas la version attendue.

### 3. Nom `chrono.local`

Sur le Raspberry (`ssh <utilisateur>@home.local`) :

```bash
sudo cp ~/chrono/chrono-alias.service /etc/systemd/system/
sudo systemctl enable --now chrono-alias
avahi-resolve -n chrono.local        # doit renvoyer l'adresse du Raspberry
```

Si un appareil ne trouve pas `chrono.local`, utiliser `https://home.local:8444`.

### 4. Installer l'application sur le téléphone

Le certificat racine du Raspberry doit déjà être installé (README de Bibli, étape 8).

- **iPhone** (iOS 18.4 ou plus récent) : ouvrir `https://chrono.local` dans Safari, puis Partager ›
  « Sur l'écran d'accueil ». Toujours lancer Chrono depuis l'écran d'accueil : l'app installée a son
  propre stockage, distinct de Safari.
- **Android** : ouvrir `https://chrono.local` dans Chrome, puis menu › « Installer l'application ».

## Mettre à jour

1. Commiter et pousser sur `main`.
2. Attendre que le build réussisse dans l'onglet Actions (une à deux minutes).
3. Depuis le PC : `.\deploy\deploy.ps1`.

Le téléphone récupère la nouvelle version au lancement suivant de Chrono sur le Wi-Fi de la
maison. Elle s'applique sur l'accueil ou les réglages, jamais pendant une séance ni dans l'éditeur.
La version en service est affichée en bas des Réglages.

- **Configuration modifiée** (`chrono.caddy`, `chrono-alias.service`) : ajouter `-Config`. Si
  `chrono-alias.service` a changé, refaire la commande `sudo cp` de l'étape 3, puis
  `sudo systemctl restart chrono-alias`.
- **Retour arrière** : `.\deploy\deploy.ps1 -Version sha-xxxxxxx`. Le script affiche la version
  précédente après chaque déploiement, et les versions disponibles sont dans les Releases du dépôt.

## Sauvegarde des séries

Les séries ne sont que sur le téléphone. Réglages › « Exporter les séries » produit un fichier
`chrono-series-AAAAMMJJ.json` à garder (Fichiers, Drive, mail…). « Importer » ajoute les séries d'un
fichier, sans modifier celles déjà présentes. Utile aussi pour copier des séries sur un autre
téléphone.

## Bon usage pendant la séance

- Les bips se mélangent à la musique. Sur iPhone, ils sont coupés en mode silencieux.
- Pour changer de morceau, passer par le centre de contrôle ou l'écran verrouillé, **sans quitter
  Chrono** : en arrière-plan, le navigateur suspend l'application et les bips ne sont plus garantis.
  Le temps affiché reste juste au retour.

## Développement

```bash
npm install
npm run dev        # http://localhost:5173, et sur le réseau local pour un téléphone
npm test
npm run build && npm run preview
npm run icons      # régénère les icônes PNG de public/icons
```

Le service worker et le maintien de l'écran allumé exigent HTTPS, ou `localhost`. Sur un téléphone,
en HTTP sur le réseau local, l'application s'affiche, mais sans ces deux fonctions.

Conventions : tout le code est en anglais (noms, commentaires, commits). L'interface et les
messages des scripts sont en français.
