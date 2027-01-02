// The fixed part of A-Toolbox for Windows: picks the newest engine and runs it (same role as macos/launcher.sh).
// The engine (core/, windows/run.mjs, apps.json...) is updated on its own in the data folder. Keep this file as small as
// possible: users only get a new one by downloading A-Toolbox again (then raise SHELL here and "shell" in tools/make-manifest.mjs).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const SHELL = 1;
const here = path.dirname(fileURLToPath(import.meta.url));
const data = process.env.AL_DATA_DIR || path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "A-Toolbox");

// The shortcut opens a minimised console: leave it at once and go on without any window.
if (!process.env.AL_HIDDEN) {
  spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { detached: true, windowsHide: true, stdio: "ignore", cwd: os.homedir(), env: { ...process.env, AL_HIDDEN: "1" } }).unref();
} else {
  const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (_) { return ""; } };
  const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  let engine = path.join(here, "engine"), best = read(path.join(engine, "VERSION")).trim();
  let names = [];
  try { names = fs.readdirSync(path.join(data, "engine")); } catch (_) {}
  for (const name of names) {
    const dir = path.join(data, "engine", name), version = read(path.join(dir, "VERSION")).trim();
    if (!/^\d+\.\d+\.\d+$/.test(version) || !fs.existsSync(path.join(dir, "ready")) || !newer(version, best)) continue;
    // An engine that twice did not manage to reach Alchemy is left aside.
    if (read(path.join(dir, "starts")).split("\n").length > 2) continue;
    best = version; engine = dir;
  }
  Object.assign(process.env, { AL_RES: here, AL_SHELL: String(SHELL), AL_STARTS: "" });
  if (path.dirname(engine) !== here && process.argv.length < 3) {
    process.env.AL_STARTS = path.join(engine, "starts"); // removed by the engine once it works
    try { fs.appendFileSync(process.env.AL_STARTS, "start\n"); } catch (_) {}
  }
  await import(pathToFileURL(path.join(engine, "windows", "run.mjs")).href);
}
