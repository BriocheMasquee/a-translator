#!/bin/bash
# Builds "A-Toolbox.app", a double-clickable app that contains everything it needs (except Node.js 22+).
#
#   bash macos/build-launcher.sh [destination.app]
#
# The embedded copies of the apps are the published ones (addresses in apps.json). To embed others, put
# <id>.user.js files in a folder and give it: APPS_DIR=/path bash macos/build-launcher.sh
#
# The app is a small AppleScript applet that starts Contents/Resources/launcher.sh in the background. Being a real
# app matters: a second double-click is delivered to it instead of starting another one.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="${1:-$ROOT/dist/A-Toolbox.app}"
VERSION="$(cat "$ROOT/VERSION")"
NODE="$(command -v node || true)"
[ -n "$NODE" ] && "$NODE" -e 'process.exit(typeof WebSocket==="function"?0:1)' || { echo "Node.js 22 or newer is required."; exit 1; }
case "$OUT" in *.app) ;; *) echo "The destination must end with .app"; exit 1 ;; esac

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/apps" "$(dirname "$OUT")"
"$NODE" "$ROOT/tools/make-manifest.mjs" --check
"$NODE" "$ROOT/tools/collect-apps.mjs" "$TMP/apps" ${APPS_DIR:+"$APPS_DIR"}

cat > "$TMP/main.applescript" <<'APPLESCRIPT'
global startedAt

on launcherPath()
	return quoted form of ((POSIX path of (path to me)) & "Contents/Resources/launcher.sh")
end launcherPath

on run
	set startedAt to current date
	do shell script "rm -f \"$HOME/Library/Caches/a-toolbox.pid\"; /bin/bash " & launcherPath() & " >/dev/null 2>&1 &"
end run

-- Double-click while the launcher is already running.
on reopen
	do shell script "/bin/bash " & launcherPath() & " --already >/dev/null 2>&1 &"
end reopen

-- Stay alive while launcher.sh runs (it keeps its PID in a file), then quit.
on idle
	if startedAt is missing value then return 5
	if ((current date) - startedAt) < 20 then return 3
	try
		do shell script "kill -0 \"$(cat \"$HOME/Library/Caches/a-toolbox.pid\")\""
	on error
		quit
	end try
	return 3
end idle
APPLESCRIPT

APP="$TMP/A-Toolbox.app"
osacompile -s -o "$APP" "$TMP/main.applescript"
RES="$APP/Contents/Resources"
mkdir -p "$RES/engine/core" "$RES/engine/macos"
cp -X "$ROOT"/core/*.mjs "$RES/engine/core/"
cp -X "$HERE/run.sh" "$RES/engine/macos/"
cp -X "$ROOT/apps.json" "$ROOT/VERSION" "$RES/engine/"
cp -XR "$TMP/apps" "$RES/apps"
cp -X "$HERE/launcher.sh" "$RES/"
chmod +x "$RES/launcher.sh"
# To give the app to someone else: SHARE=1 leaves out the path of this Mac's Node.js.
[ -n "${SHARE:-}" ] || printf '%s' "$NODE" > "$RES/node-path"
cp -X "$HERE/icon/a-toolbox.icns" "$RES/applet.icns"
rm -f "$RES/Assets.car"

PL="$APP/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string "io.github.briochemasquee.a-toolbox" "$PL"
plutil -replace CFBundleName -string "A-Toolbox" "$PL"
plutil -replace CFBundleShortVersionString -string "$VERSION" "$PL"
plutil -replace LSUIElement -bool true "$PL"
plutil -remove CFBundleIconName "$PL" 2>/dev/null || true
for k in $(plutil -convert json -o - "$PL" | grep -o 'NS[A-Za-z]*UsageDescription' | sort -u); do plutil -remove "$k" "$PL"; done
plutil -replace NSAppleEventsUsageDescription -string "A-Toolbox closes Alchemy, when you agree, to open it again with your apps." "$PL"
# Only asked in "pipe mode", where macOS sees Alchemy as a part of the launcher.
plutil -replace NSCameraUsageDescription -string "Alchemy, started by A-Toolbox, uses the camera for video chat." "$PL"
plutil -replace NSMicrophoneUsageDescription -string "Alchemy, started by A-Toolbox, uses the microphone for voice chat." "$PL"
plutil -lint "$PL" >/dev/null

# Signed in a temporary folder: Finder and iCloud add attributes that codesign refuses.
xattr -cr "$APP" 2>/dev/null || true
codesign --force --deep -s - "$APP"
codesign --verify --deep --strict "$APP"
rm -rf "$OUT"
ditto "$APP" "$OUT"
echo "Built: $OUT ($VERSION)"
