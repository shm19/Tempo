#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/.."
dest="${TEMPO_BACKUP_DIR:?Set TEMPO_BACKUP_DIR to the host folder for snapshots}"
keep="${TEMPO_BACKUP_KEEP:-14}"
name="tempo-$(date +%Y-%m-%dT%H%M%S).sqlite3"
mkdir -p "$dest"
trap 'docker compose exec -T tempo rm -f "/data/$name"' EXIT
docker compose exec -T tempo tempo backup "/data/$name"
docker compose cp "tempo:/data/$name" "$dest/$name"
test -s "$dest/$name"
ls -1t "$dest"/tempo-*.sqlite3 | tail -n +"$((keep + 1))" | while read -r old; do rm -f "$old"; done
if [ -n "${TEMPO_BACKUP_REMOTE:-}" ]; then
  rsync -a --delete --include='tempo-*.sqlite3' --exclude='*' "$dest/" "$TEMPO_BACKUP_REMOTE"
fi
echo "$dest/$name"
