#!/bin/zsh
set -eu
cd "${0:A:h}"
umask 077
export TEMPO_BIND=127.0.0.1:4300
export TEMPO_WEB="$PWD/web/dist"
export TEMPO_DB="${TEMPO_DB:-$PWD/data/tempo.sqlite3}"
if [[ ! -x bin/tempo || ! -f web/dist/index.html ]]; then
  print 'Build the app first with npm run build and copy the release executable into bin/tempo.'
  exit 1
fi
print 'Open http://127.0.0.1:4300 in a browser. Press Control-C to stop Tempo.'
exec ./bin/tempo serve
