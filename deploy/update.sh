#!/usr/bin/env bash
# Updates Chrono on the Raspberry to a version published by CI (GitHub release).
# Run by deploy.ps1 from the PC. Also usable directly on the Raspberry:
#   ~/chrono/update.sh sha-a1b2c3d
# Messages are in French: they are shown to the user.
set -euo pipefail

readonly REPOSITORY="vincentbranchet/chrono"
readonly KEEP=5

version="${1:?Usage : update.sh sha-xxxxxxx}"
if [[ ! "$version" =~ ^sha-[0-9a-f]{7}$ ]]; then
  echo "Version invalide : $version (attendu : sha-xxxxxxx)." >&2
  exit 1
fi

www="$HOME/www"
releases="$www/chrono-releases"
target="$releases/$version"
mkdir -p "$releases"

previous=""
if [[ -L "$www/chrono" ]]; then
  previous=$(basename "$(readlink "$www/chrono")")
fi

if [[ ! -d "$target" ]]; then
  echo "Téléchargement de $version..."
  workdir=$(mktemp -d)
  trap 'rm -rf "$workdir"' EXIT
  url="https://github.com/$REPOSITORY/releases/download/$version/chrono-$version.tar.gz"
  if ! curl -fsSL -o "$workdir/site.tar.gz" "$url"; then
    echo >&2
    echo "Version $version introuvable. Rien n'a changé sur le Raspberry." >&2
    echo "Le build de ce commit n'est pas terminé ou a échoué : voir l'onglet Actions du dépôt." >&2
    exit 1
  fi
  mkdir "$workdir/site"
  tar -xzf "$workdir/site.tar.gz" -C "$workdir/site"
  if [[ ! -f "$workdir/site/index.html" ]]; then
    echo "Archive de $version invalide (index.html absent). Rien n'a changé." >&2
    exit 1
  fi
  mv "$workdir/site" "$target"
fi
# Marks the version as the most recent one, for the cleanup below (also on a rollback).
touch "$target"

# Atomic switch: a new link is renamed over the old one. Caddy serves it at the next request.
ln -sfn "chrono-releases/$version" "$www/chrono.new"
mv -T "$www/chrono.new" "$www/chrono"

served=$(curl -fsk --max-time 10 --resolve chrono.local:443:127.0.0.1 https://chrono.local/version.txt || true)
if [[ "$served" != "$version" ]]; then
  echo "Chrono ne répond pas avec la version attendue (reçu : « ${served:-rien} »)." >&2
  echo "- Configuration absente : lancer deploy.ps1 -Config." >&2
  echo "- Journaux de Caddy : cd ~/socle && docker compose logs --tail 50 caddy" >&2
  if [[ -n "$previous" && "$previous" != "$version" ]]; then
    echo "Retour arrière : deploy.ps1 -Version $previous" >&2
  fi
  exit 1
fi

# Keeps the most recent versions.
ls -1t "$releases" | tail -n +$((KEEP + 1)) | while read -r old; do
  if [[ "$old" != "$version" ]]; then rm -rf "${releases:?}/$old"; fi
done

echo "Chrono $version est en service."
if [[ -n "$previous" && "$previous" != "$version" ]]; then
  echo "Version précédente : $previous (retour arrière : deploy.ps1 -Version $previous)."
fi
