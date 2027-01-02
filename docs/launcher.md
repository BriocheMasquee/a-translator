# The A-Toolbox launcher, in detail

[Back to the home page](../README.md) · 🇫🇷 [Français](launcher.fr.md)

## Updates

Each time it starts, A-Toolbox looks for a newer version of each app in this repository. If there is one, it is checked, used and kept. Offline, or if something goes wrong, the last working copy is used.

A-Toolbox also updates itself: a new version is downloaded while you play, checked, and used the next time you start it. If it does not work, the previous one is used again. Rarely, a new version may need a fresh download: a message then offers to open the page.

To stop all these checks, put an empty file named `no-auto-update` in the data folder of A-Toolbox:

- macOS: `~/Library/Application Support/A-Toolbox/`
- Windows: `%APPDATA%\A-Toolbox\`

## Your own scripts

Put your own `*.user.js` files in a `personal-scripts` folder, inside that same data folder. They are added to Alchemy next to the apps, and are never updated. They run with your Alchemy session: only use scripts you trust.

If you write the apps yourself, a `workshop.txt` file in the data folder can list your work folders, one per line. At each start, A-Toolbox then uses the scripts and the A-Translator dictionaries it finds there when they are at least as recent as the others.

## How it works

A-Toolbox starts Alchemy with a debugging port that only your own computer can reach, while Alchemy is open, and uses it to add the scripts to Alchemy's pages. Other programs running on your computer could reach that port too. On a Mac, to avoid opening a port, put an empty file named `pipe-mode` in the data folder; Alchemy then closes if A-Toolbox stops.

If something does not work, the log is `~/Library/Logs/A-Toolbox.log` on a Mac, `%APPDATA%\A-Toolbox\A-Toolbox.log` on Windows.

## Build it yourself

```sh
bash macos/build-launcher.sh   # on a Mac: creates dist/A-Toolbox.app
node windows/build.mjs         # on any system: creates the zip for Windows, in dist/
node tests/run.mjs             # tests, needs Chrome or Chromium (CHROME=/path/to/chrome)
```

- `apps.json`: the list of the apps
- `engine.json`: checksums of the files that update themselves (`node tools/make-manifest.mjs`)
- `core/`: updates, messages and injection, shared by all systems
- `macos/`: the Mac app
- `windows/`: the Windows version
