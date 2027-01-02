// Starts Alchemy with the apps, then stays alive while Alchemy runs. Run by launcher.mjs, which gives AL_RES (its folder).
//   (nothing)  normal start
//   --check    only checks the installation (log)
// Log: %APPDATA%\A-Toolbox\A-Toolbox.log
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dataDir } from "../core/paths.mjs";
import { message } from "../core/messages.mjs";
import { alert, ask, notify } from "../core/notice.mjs";
import { launch } from "./flow.mjs";
import * as system from "./system.mjs";

const engine = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const res = process.env.AL_RES, data = dataDir(), logFile = path.join(data, "A-Toolbox.log");
const opened = path.join(data, "alchemy-opened"); // there once this launcher has opened Alchemy
fs.mkdirSync(data, { recursive: true });
const log = (text) => { try { fs.appendFileSync(logFile, text + "\n"); } catch (_) {} };
// This engine is fine: what stops us is something else (see launcher.mjs).
const engineOk = () => { if (process.env.AL_STARTS) fs.rmSync(process.env.AL_STARTS, { force: true }); };
const version = fs.readFileSync(path.join(engine, "VERSION"), "utf8").trim();

// Held while the launcher runs, and freed by Windows whatever happens.
const onlyOne = () => new Promise((resolve) => {
  const lock = net.createServer((s) => s.destroy());
  lock.once("error", () => resolve(false));
  lock.listen("\\\\.\\pipe\\a-toolbox-" + (process.env.USERNAME || "user"), () => { lock.unref(); resolve(true); });
});

const inject = (port) => new Promise((resolve) => {
  fs.writeFileSync(opened, "");
  const child = spawn(process.execPath, [path.join(engine, "core", "inject.mjs"), String(port), path.join(res, "apps")], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  for (const out of [child.stdout, child.stderr]) out.setEncoding("utf8").on("data", (t) => log(t.trimEnd()));
  child.once("error", (e) => { log("injector: " + e.message); resolve(1); });
  child.once("close", resolve);
});

if (process.argv.includes("--check")) {
  log(`check ok: engine ${version}, node ${process.version}, language message: ${message("cancel")}, Alchemy: ${await system.findAlchemy(data)}, apps: ${fs.readdirSync(path.join(res, "apps")).join(" ")}`);
} else if (!(await onlyOne())) {
  engineOk();
  // Alchemy was opened and is gone: this launcher is about to stop.
  const key = fs.existsSync(opened) && !(await system.isRunning()) ? "justClosed" : "already";
  log("second start: " + key);
  await notify(message(key));
} else {
  try { if (fs.statSync(logFile).size > 1e6) fs.rmSync(logFile); } catch (_) {}
  fs.rmSync(opened, { force: true });
  log(`=== ${new Date().toISOString()} === engine ${version}`);
  let code = 1;
  try { code = await launch({ system: { ...system, findAlchemy: () => system.findAlchemy(data), chooseAlchemy: () => system.chooseAlchemy(data) }, inject, message, alert, ask, notify, log, engineOk }); }
  catch (e) { log("unexpected: " + (e.stack || e)); }
  fs.rmSync(opened, { force: true });
  process.exit(code);
}
