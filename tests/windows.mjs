// node tests/windows.mjs <folder of Electron>   On a real Windows (GitHub Actions): installs A-Toolbox, starts it by its shortcut and
// lets it work with a false Alchemy made with Electron. Do not run it on a computer where Alchemy or A-Toolbox is installed.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { execFileSync, spawn, spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { ask, notify, powershell } from "../core/notice.mjs";
import * as system from "../windows/system.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), ELECTRON = process.argv[2];
let ko = 0; const ok = (n, c, x = "") => { if (!c) ko++; console.log(c ? "ok  " : "FAIL", n, c ? "" : x); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (test, seconds = 40) => { for (let i = 0; i < seconds * 2; i++) { if (await test()) return true; await sleep(500); } return false; };
const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "Été à la mer "))), programs = path.join(process.env.LOCALAPPDATA, "Programs"), data = path.join(process.env.APPDATA, "A-Toolbox");
const target = path.join(programs, "A-Toolbox"), alchemy = path.join(programs, "Alchemy"), result = path.join(tmp, "result.json"), logFile = path.join(data, "A-Toolbox.log");
if (fs.existsSync(target) || fs.existsSync(alchemy)) { console.error("A-Toolbox or Alchemy is installed here."); process.exit(2); }
const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch (_) { return ""; } };
const runs = () => { try { return JSON.parse(read(result)); } catch (_) { return {}; } };

// A false Alchemy: same program name, same address.
fs.cpSync(ELECTRON, alchemy, { recursive: true }); fs.renameSync(path.join(alchemy, "electron.exe"), path.join(alchemy, "Alchemy.exe"));
fs.mkdirSync(path.join(alchemy, "resources", "app")); fs.writeFileSync(path.join(alchemy, "resources", "app", "package.json"), '{"name":"alchemy","main":"main.js"}');
fs.writeFileSync(path.join(alchemy, "resources", "app", "main.js"), `const { app, BrowserWindow, protocol } = require("electron");
app.whenReady().then(() => { protocol.handle("https", () => new Response("<body>page</body>", { headers: { "content-type": "text/html" } }));
const w = new BrowserWindow({ width: 600, height: 400 }); w.loadURL("https://app.alchemyrpg.com/home");
const t = setInterval(async () => { try { const r = await w.webContents.executeJavaScript("window.runs || []"); require("fs").writeFileSync(${JSON.stringify(result)}, JSON.stringify({ runs: r, pid: process.pid, env: Object.keys(process.env).filter((k) => k.startsWith("AL_")) })); } catch (_) {} }, 500); w.on("close", () => clearInterval(t)); }); app.on("window-all-closed", () => app.quit());`);

// The zip as the user gets it.
const apps = path.join(tmp, "apps"); fs.mkdirSync(apps);
for (const [id, name] of [["a-translator", "A-Translator"], ["a-organizer", "A-Organizer"], ["a-smith", "A-Smith"]]) fs.writeFileSync(path.join(apps, id + ".user.js"), `// ==UserScript==\n// @name         ${name}\n// @version      99.0.0\n// ==/UserScript==\n(window.runs = window.runs || []).push("${name}");\n//${"x".repeat(6000)}\n`);
execFileSync(process.execPath, [path.join(ROOT, "windows/build.mjs"), apps], { stdio: "inherit" });
execFileSync("tar", ["-xf", path.join(ROOT, "dist", `A-Toolbox-Windows-${read(path.join(ROOT, "VERSION")).trim()}.zip`)], { cwd: tmp });
const installer = (...a) => spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(tmp, "A-Toolbox", "app", "install.ps1"), "-Quiet", ...a], { encoding: "utf8" });
let r = installer(); ok("install", r.status === 0, r.stdout + r.stderr);
r = installer(); ok("install again", r.status === 0, r.stdout + r.stderr);
const { out: folders } = await powershell("[Environment]::GetFolderPath('Desktop'); [Environment]::GetFolderPath('Programs')");
const links = folders.split(/\r?\n/).map((d) => path.join(d.trim(), "A-Toolbox.lnk")); ok("shortcuts", links.length === 2 && links.every((l) => fs.existsSync(l)), links.join());
r = spawnSync(process.execPath, [path.join(target, "launcher.mjs"), "--check"]); ok("--check", await until(() => /check ok: .*Alchemy\.exe/.test(read(logFile)), 20), read(logFile));

const open = () => powershell("Start-Process -FilePath $env:LINK", { LINK: links[0] });
const launchers = async () => Number((await powershell("@(Get-CimInstance Win32_Process -Filter 'Name=''node.exe''' | Where-Object { $_.CommandLine -like '*launcher.mjs*' }).Count")).out);
await open(); ok("the three apps are in the page", await until(() => runs().runs?.length === 3), JSON.stringify(runs()) + read(logFile));
ok("Alchemy does not get the launcher's settings", runs().env?.length === 0, JSON.stringify(runs().env));
ok("no visible window", (await powershell("@(Get-Process node | Where-Object { $_.MainWindowHandle -ne 0 }).Count")).out === "0");
ok("Alchemy is seen with its apps", await system.isRunning() && !(await system.runsWithoutApps()));
await sleep(3000); await open(); await sleep(12000); ok("one launcher at a time", await launchers() === 1 && read(logFile).split("===").length === 3, await launchers() + read(logFile));
ok("second start, Alchemy open", /second start: already/.test(read(logFile)), read(logFile));
ok("closes Alchemy", await system.quit()); await open(); ok("second start, Alchemy just closed", await until(() => /second start: justClosed/.test(read(logFile)), 15), read(logFile));
ok("then ends by itself", await until(async () => await launchers() === 0) && /injector ended \(code 0\)/.test(read(logFile)), read(logFile));

const bare = spawn(path.join(alchemy, "Alchemy.exe"), { detached: true, stdio: "ignore" }); bare.unref(); await until(system.isRunning); await sleep(3000);
ok("Alchemy without its apps is recognised", await system.runsWithoutApps());
const key = (k) => powershell("$s = New-Object -ComObject WScript.Shell; if ($s.AppActivate('A-Toolbox')) { Start-Sleep -Milliseconds 300; $s.SendKeys($env:KEY); 'sent' }", { KEY: k });
const answer = async (k) => { let sent = false; await until(async () => (sent = (await key(k)).out === "sent"), 20); return sent; };
fs.rmSync(result, { force: true }); await open(); await answer("{ENTER}");
ok("already open: asked, closed and reopened with the apps", await until(() => runs().runs?.length === 3, 60), JSON.stringify(runs()) + read(logFile)); await system.quit(); await until(async () => await launchers() === 0);
let t = Date.now(); ok("no answer means no", await ask("L’été, c’est « $env:X » ' \" ?", "", "", { seconds: 3 }) === false && Date.now() - t > 2500);
const escape = ask("Test", "", "", { seconds: 30 }); await answer("{ESC}"); ok("Escape means no", await escape === false);
await notify("Mise à jour : l’essai"); ok("notification", true);

const elsewhere = path.join(tmp, "Jeux d’été"); fs.renameSync(alchemy, elsewhere);
const lnk = path.join(path.dirname(links[1]), "Alchemy VTT.lnk"); await powershell("$l = (New-Object -ComObject WScript.Shell).CreateShortcut($env:LINK); $l.TargetPath = $env:EXE; $l.Save()", { LINK: lnk, EXE: path.join(elsewhere, "Alchemy.exe") });
let found = await system.findAlchemy(data); ok("found through its shortcut", found === path.join(elsewhere, "Alchemy.exe"), found); fs.rmSync(lnk);
ok("not found", await system.findAlchemy(data) === ""); fs.writeFileSync(path.join(data, "alchemy-path.txt"), path.join(elsewhere, "Alchemy.exe")); ok("found where the user said", await system.findAlchemy(data) === path.join(elsewhere, "Alchemy.exe"));
r = installer("-Remove"); ok("uninstall", r.status === 0 && !fs.existsSync(target) && links.every((l) => !fs.existsSync(l)), r.stdout + r.stderr);
console.log("--- log\n" + read(logFile)); console.log("failures", ko); process.exit(ko ? 1 : 0);
