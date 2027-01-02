#!/bin/bash
# Starts Alchemy with the apps, then stays alive while Alchemy runs. Run by launcher.sh, which gives AL_RES (the app's resources).
#   (nothing)  normal start
#   --already  only says that the launcher is already running
#   --check    only checks the installation (log)
# Log: ~/Library/Logs/A-Toolbox.log
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
ENGINE="$(cd "$(dirname "$0")/.." && pwd)"
RES="$AL_RES"
PIDFILE="$HOME/Library/Caches/a-toolbox.pid"
OPENED="${PIDFILE%.pid}.opened" # there once this launcher has opened Alchemy
LOG="$HOME/Library/Logs/A-Toolbox.log"

# Texts are passed as arguments, never pasted into the AppleScript code.
notify() { osascript -e 'on run argv' -e 'display notification (item 1 of argv) with title "A-Toolbox"' -e 'end run' "$1" >/dev/null 2>&1 || true; }
alert()  { osascript -e 'on run argv' -e 'display dialog (item 1 of argv) with title "A-Toolbox" buttons {"OK"} default button 1 with icon caution' -e 'end run' "$1" >/dev/null 2>&1 || true; }
# ask <text> <"no" button> <"yes" button>: succeeds only when "yes" was chosen (closing or 5 minutes without an answer = no)
ask() {
  local a
  a="$(osascript -e 'on run argv' -e 'return button returned of (display dialog (item 1 of argv) with title "A-Toolbox" buttons {item 2 of argv, item 3 of argv} default button 2 with icon note giving up after 300)' -e 'end run' "$1" "$2" "$3" 2>/dev/null)" || return 1
  [ "$a" = "$3" ]
}

# Node.js: the path found when the app was built, then the usual places (Finder gives apps a minimal PATH).
find_node() {
  local c
  for c in "$(cat "$RES/node-path" 2>/dev/null)" /opt/homebrew/bin/node /usr/local/bin/node "$HOME"/.nvm/versions/node/*/bin/node; do
    [ -n "$c" ] && [ -x "$c" ] && "$c" -e 'process.exit(typeof WebSocket==="function"?0:1)' 2>/dev/null && { printf '%s' "$c"; return 0; }
  done
  return 1
}
# This engine is fine: what stops us is something else (see launcher.sh).
engine_ok() { [ -z "${AL_STARTS:-}" ] || rm -f "$AL_STARTS"; }
msg() { "$NODE" "$ENGINE/core/messages.mjs" "$@"; }

alchemy_installed() { [ -d /Applications/Alchemy.app ] || osascript -e 'id of application "Alchemy"' >/dev/null 2>&1; }
alchemy_running() { pgrep -x Alchemy >/dev/null; }
# Alchemy runs but was not started by a launcher: typically it updated itself and restarted on its own.
alchemy_running_without_apps() {
  local pid
  for pid in $(pgrep -x Alchemy); do
    ps -p "$pid" -o command= 2>/dev/null | grep -Eq -- "--remote-debugging-(port=|pipe)" || return 0
  done
  return 1
}
quit_alchemy() {
  osascript -e 'tell application "Alchemy" to quit' >/dev/null 2>&1 || true
  for _ in $(seq 1 30); do alchemy_running || return 0; sleep 0.5; done
  ! alchemy_running
}
open_alchemy() { open -a Alchemy --args "--remote-debugging-port=$1"; }
run_injector() { "$NODE" "$ENGINE/core/inject.mjs" "$@" "$RES/apps"; }

# Option: with an empty file "pipe-mode" in the data folder no network port is opened, but Alchemy then closes with the launcher.
ALCHEMY_BIN=/Applications/Alchemy.app/Contents/MacOS/Alchemy
use_pipe() { [ -f "$HOME/Library/Application Support/A-Toolbox/pipe-mode" ] && [ -x "$ALCHEMY_BIN" ]; }

[ -n "${AL_TEST_STUBS:-}" ] && . "$AL_TEST_STUBS"

if [ "${1:-}" = "--already" ]; then
  # Alchemy was opened and is gone: this launcher is about to stop.
  key=already; [ -f "$OPENED" ] && ! alchemy_running && key=justClosed
  NODE="$(find_node)" && notify "$(msg "$key")"
  exit 0
fi

mkdir -p "$(dirname "$PIDFILE")" "$(dirname "$LOG")"
if [ "${1:-}" != "--check" ]; then
  echo $$ > "$PIDFILE"
  rm -f "$OPENED"
  trap 'rm -f "$PIDFILE" "$OPENED"' EXIT
fi
[ -f "$LOG" ] && [ "$(wc -c < "$LOG")" -gt 1000000 ] && : > "$LOG"
exec >>"$LOG" 2>&1
echo "=== $(date '+%F %T') === engine $(cat "$ENGINE/VERSION")"

if ! NODE="$(find_node)"; then
  echo "Node.js 22+ not found"
  engine_ok
  alert "A-Toolbox needs Node.js 22 or newer (https://nodejs.org)."
  exit 1
fi
if [ "${1:-}" = "--check" ]; then
  echo "check ok: engine $(cat "$ENGINE/VERSION"), node $("$NODE" --version), language message: $(msg cancel), apps: $(cd "$RES/apps" && ls | tr '\n' ' ')"
  exit 0
fi

if ! alchemy_installed; then echo "Alchemy not found"; engine_ok; alert "$(msg notFound)"; exit 1; fi

# An app that already runs ignores startup options: it has to be restarted.
if alchemy_running; then
  if ! ask "$(msg openedWithout)" "$(msg cancel)" "$(msg closeReopen)"; then echo "cancelled"; engine_ok; exit 0; fi
  if ! quit_alchemy; then echo "Alchemy did not close"; engine_ok; alert "$(msg notClosed)"; exit 1; fi
fi

MAX_RELAUNCHES=3
relaunches=0
while :; do
  if use_pipe; then
    echo "pipe mode"
    : > "$OPENED"
    run_injector --pipe-app "$ALCHEMY_BIN"
  else
    PORT=$((20000 + RANDOM % 20000)) # local (127.0.0.1) debugging port, only while Alchemy runs
    echo "port $PORT"
    if ! open_alchemy "$PORT"; then alert "$(msg cannotOpen)"; exit 1; fi
    : > "$OPENED"
    run_injector "$PORT"
  fi
  echo "injector ended (code $?)"

  # After an update Alchemy restarts on its own a few seconds later: wait to see whether it comes back.
  for _ in $(seq 1 "${AL_GRACE_SECONDS:-6}"); do alchemy_running && break; sleep 1; done
  alchemy_running_without_apps || break

  if [ "$relaunches" -ge "$MAX_RELAUNCHES" ]; then echo "too many relaunches"; notify "$(msg keepsRestarting)"; break; fi
  # Ask first: an unsent message would be lost.
  if ! ask "$(msg restarted)" "$(msg notNow)" "$(msg reopen)"; then echo "relaunch refused"; break; fi
  relaunches=$((relaunches + 1))
  echo "relaunch $relaunches"
  if ! quit_alchemy; then echo "Alchemy did not close"; alert "$(msg notClosed)"; break; fi
done
