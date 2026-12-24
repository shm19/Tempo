#!/bin/zsh
set -eu
umask 077
script="${0:A}"
cd "${script:h}/.."
label=com.shayan.tempo.backup
dest="${TEMPO_BACKUP_DIR:-$HOME/Tempo Backups}"
keep="${TEMPO_BACKUP_KEEP:-30}"
db="${TEMPO_DB:-$PWD/data/tempo.sqlite3}"
bin="${TEMPO_BIN:-$PWD/bin/tempo}"

[[ "$keep" == <1-> ]] || { print -u2 "TEMPO_BACKUP_KEEP must be 1 or more"; exit 1 }

if [[ "${1:-}" == install ]]; then
  if [[ -n "${TEMPO_BACKUP_DIR:-}${TEMPO_BACKUP_KEEP:-}${TEMPO_DB:-}" ]]; then
    print -u2 "The daily backup always uses ~/Tempo Backups and keeps 30. Unset the TEMPO_ variables first."
    exit 1
  fi
  plist="$HOME/Library/LaunchAgents/$label.plist"
  rm -f "$plist"
  plutil -create xml1 "$plist"
  plutil -insert Label -string "$label" "$plist"
  plutil -insert ProgramArguments -json '[]' "$plist"
  plutil -insert ProgramArguments.0 -string /bin/zsh "$plist"
  plutil -insert ProgramArguments.1 -string "$script" "$plist"
  plutil -insert ProgramArguments.2 -string scheduled "$plist"
  plutil -insert RunAtLoad -bool true "$plist"
  plutil -insert StartCalendarInterval -json '{"Hour":13,"Minute":0}' "$plist"
  plutil -insert StandardOutPath -string "$HOME/Library/Logs/tempo-backup.log" "$plist"
  plutil -insert StandardErrorPath -string "$HOME/Library/Logs/tempo-backup.log" "$plist"
  launchctl bootout "gui/$UID/$label" 2>/dev/null || true
  launchctl bootstrap "gui/$UID" "$plist"
  print "Daily backup at 13:00 into $dest"
  exit 0
fi

part="$dest/.tempo-$$.part"
finish() {
  code=$?
  rm -f "$part" "$part-wal" "$part-shm"
  if (( code )) && [[ "$1" == scheduled ]]; then
    osascript -e 'display notification "Open ~/Library/Logs/tempo-backup.log for the reason." with title "Tempo backup failed"' || true
  fi
  exit $code
}
trap "finish '${1:-}'" EXIT

[[ -s "$db" ]] || { print -u2 "No Tempo database at $db"; exit 1 }
mkdir -p "$dest"
TEMPO_DB="$db" "$bin" backup "$part"
[[ "$(sqlite3 "$part" 'PRAGMA quick_check')" == ok ]] || { print -u2 "The new backup failed its integrity check"; exit 1 }
name="$dest/tempo-$(date +%F).sqlite3"
mv -f "$part" "$name"
saved=("$dest"/tempo-<->-<->-<->.sqlite3(NOn))
if (( $#saved > keep )); then rm -f -- "${(@)saved[keep+1,-1]}"; fi
print "$name"
