#!/bin/bash
# The fixed part of A-Toolbox.app: picks the newest engine and runs it. The engine (core/, macos/run.sh, apps.json) is
# updated on its own in the data folder, so the app itself never has to be replaced. Keep this file as small as possible:
# users only get a new one by downloading the app again (then raise AL_SHELL here and "shell" in tools/make-manifest.mjs).
RES="$(cd "$(dirname "$0")" && pwd)"
DATA="${AL_DATA_DIR:-$HOME/Library/Application Support/A-Toolbox}"
export AL_RES="$RES" AL_SHELL=1 AL_STARTS=""

ENGINE="$RES/engine"
best="$(cat "$ENGINE/VERSION")"
for d in "$DATA"/engine/[0-9]*; do
  [ -f "$d/ready" ] || continue
  v="$(cat "$d/VERSION" 2>/dev/null)"
  [ -n "$v" ] && [ "$v" != "$best" ] || continue
  # An engine that twice did not manage to reach Alchemy is left aside.
  [ -f "$d/starts" ] && [ "$(wc -l < "$d/starts")" -ge 2 ] && continue
  if [ "$(printf '%s\n%s\n' "$best" "$v" | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)" = "$v" ]; then best="$v"; ENGINE="$d"; fi
done
if [ "$ENGINE" != "$RES/engine" ] && [ $# -eq 0 ]; then
  export AL_STARTS="$ENGINE/starts" # removed by the engine once it works
  echo start >> "$AL_STARTS"
fi
exec /bin/bash "$ENGINE/macos/run.sh" "$@"
