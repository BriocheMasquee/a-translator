#!/usr/bin/env node
// Injects the apps into every page of Alchemy's desktop app. Nothing in Alchemy's files is modified.
//
//   node inject.mjs <port> <folder of the embedded apps>              Alchemy was started with --remote-debugging-port
//   node inject.mjs --pipe-app <binary> <folder of the embedded apps>  starts Alchemy itself, without any network port
//   options: --origin <URL>, --pipe-arg <arg> (tests)
//
// Keeps running while Alchemy runs (new pages and reloads are handled) and ends with it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { Cdp } from "./cdp.mjs";
import { CdpPipe } from "./cdp-pipe.mjs";
import { dataDir } from "./paths.mjs";
import { pickApps } from "./update.mjs";
import { selfUpdate, DOWNLOAD_PAGE } from "./self-update.mjs";
import { readPersonalScripts } from "./personal-scripts.mjs";
import { readWorkshop, mergePersonal, dictionarySync } from "./workshop.mjs";
import { payload, languageProbe, OTHER_ORIGIN } from "./payload.mjs";
import { message, saveLanguage } from "./messages.mjs";
import { notify, ask, openLink } from "./notice.mjs";

const args = process.argv.slice(2);
const take = (name) => { const i = args.indexOf(name); return i === -1 ? null : args.splice(i, 2)[1]; };
const origin = take("--origin") || "https://app.alchemyrpg.com";
const pipeApp = take("--pipe-app");
const pipeArgs = [];
for (let a; (a = take("--pipe-arg")); ) pipeArgs.push(a);
const port = pipeApp ? null : Number(args.shift());
const embeddedDir = args[0];
if ((!pipeApp && !port) || !embeddedDir) {
  console.error("Usage: node inject.mjs <port> <apps folder>\n       node inject.mjs --pipe-app <binary> <apps folder>");
  process.exit(2);
}

const log = (...m) => console.log("[inject]", ...m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const data = dataDir();
const here = path.dirname(fileURLToPath(import.meta.url));
const listFile = process.env.AL_APPS_JSON || path.join(here, "..", "apps.json");
const list = JSON.parse(fs.readFileSync(listFile, "utf8"));

const workshop = readWorkshop(data, log);
const apps = await pickApps(list, { embeddedDir, dataDir: data, workshop: workshop.scripts, log });
for (const a of apps) log(`app ${a.name} ${a.version} (${a.from})`);
const updated = apps.filter((a) => a.updated).map((a) => `${a.name} ${a.version}`).join(", ");
const quiet = !!process.env.AL_DATA_DIR; // tests
if (updated && !quiet) notify(message("updated", updated));
// A newer engine is prepared in the background and used at the next start. When it needs a new app, the user gets a link.
if (process.env.AL_SHELL && !quiet) {
  selfUpdate({ root: path.join(here, ".."), shell: Number(process.env.AL_SHELL), dataDir: data, log }).then(async (r) => {
    if (r?.download && await ask(message("newVersion", r.download), message("later"), message("download"))) openLink(DOWNLOAD_PAGE);
  });
}
const works = () => { if (process.env.AL_STARTS) fs.rmSync(process.env.AL_STARTS, { force: true }); }; // see macos/launcher.sh and windows/launcher.mjs
const names = list.map((a) => a.name);
const personal = mergePersonal(readPersonalScripts(path.join(data, "personal-scripts"), names, log), workshop.scripts, names);
for (const s of personal) log(`personal script ${s.name} ${s.version}`);
const scripts = [...apps, ...personal];
const launcher = fs.readFileSync(new URL("../VERSION", import.meta.url), "utf8").trim();
const timed = personal.some((s) => s.source.includes("__A_TOOLBOX__?.slow")); // one of them reads these measures
for (const d of workshop.dictionaries) log(`workshop dictionary ${d.meta.id} ${d.meta.dictVersion}`);
const sync = workshop.dictionaries.length ? dictionarySync(workshop.dictionaries, origin) : null;

const attached = new Map(); // target id -> client

async function evaluate(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", { expression, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result?.value ?? null;
}

// `open()` gives an object with send(method, params) and closed (a promise).
async function attachTarget(target, open) {
  attached.set(target.id, null);
  try {
    const cdp = await open();
    attached.set(target.id, cdp);
    let closed = false;
    cdp.closed.then(() => { closed = true; attached.delete(target.id); });
    await cdp.send("Page.enable");
    // Every future document of this page (reloads, navigations). One by one: an error in a script never affects the others.
    if (sync) await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: sync });
    for (const s of scripts) await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: payload(s, origin, { timed, launcher }) });

    // Then the document already there. Right after the launch the target may announce Alchemy's address while its
    // document is still blank: try again for a while. The payload does nothing the second time.
    for (const wait of [0, 400, 1200, 2500, 5000]) {
      await sleep(wait);
      if (closed) return;
      if (await evaluate(cdp, "location.origin") === origin) break;
    }
    if (sync && !closed) {
      try { const r = await evaluate(cdp, sync); if (r) log(r); } catch (e) { log("dictionaries: error in the page, " + e.message); }
    }
    for (const s of scripts) {
      if (closed) return;
      try { const r = await evaluate(cdp, payload(s, origin, { timed, launcher })); if (r !== OTHER_ORIGIN) log(`${s.name}: ${r}`); }
      catch (e) { log(`${s.name}: error in the page, ${e.message}`); }
    }
  } catch (e) {
    attached.delete(target.id);
    log("attach failed: " + e.message);
  }
}

// Remembers the language of A-Translator for the launcher's next start.
setInterval(async () => {
  for (const cdp of attached.values()) {
    if (!cdp) continue;
    try {
      const lang = await evaluate(cdp, languageProbe(origin));
      if (lang) { if (saveLanguage(lang, data)) log("language: " + lang); return; }
    } catch (_) {}
  }
}, Number(process.env.AL_LANGUAGE_MS) || 10_000).unref();

if (pipeApp) {
  const child = spawn(pipeApp, ["--remote-debugging-pipe", ...pipeArgs], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  child.on("error", (e) => { console.error("[inject] Alchemy cannot be started: " + e.message); process.exit(1); });
  child.on("exit", (code, signal) => {
    log(`Alchemy closed (${signal || "code " + code})`);
    process.stdout.write("", () => process.exit(0));
  });
  const stop = () => { try { child.kill("SIGTERM"); } catch (_) {} process.exit(0); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  const browser = new CdpPipe(child.stdio[3], child.stdio[4]);
  const seen = new Set();
  const consider = (info) => {
    if (!info || info.type !== "page" || seen.has(info.targetId) || String(info.url).startsWith("devtools://")) return;
    seen.add(info.targetId);
    attachTarget({ id: info.targetId }, async () => {
      const { sessionId } = await browser.send("Target.attachToTarget", { targetId: info.targetId, flatten: true });
      return browser.session(sessionId);
    });
  };
  browser.onEvent((msg) => {
    if (msg.method === "Target.targetCreated" || msg.method === "Target.targetInfoChanged") consider(msg.params?.targetInfo);
    if (msg.method === "Target.targetDestroyed") seen.delete(msg.params?.targetId);
  });
  try {
    await browser.send("Target.setDiscoverTargets", { discover: true });
    for (const info of (await browser.send("Target.getTargets")).targetInfos) consider(info);
    works();
  } catch (e) {
    console.error("[inject] no dialogue with Alchemy: " + e.message);
    process.exit(1);
  }
} else {
  const startedAt = Date.now();
  let connected = false, failures = 0;
  for (;;) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) })).json();
      if (!connected) works();
      connected = true;
      failures = 0;
      for (const t of targets) {
        if (t.type !== "page" || !t.webSocketDebuggerUrl || t.url.startsWith("devtools://") || attached.has(t.id)) continue;
        attachTarget(t, async () => { const cdp = new Cdp(t.webSocketDebuggerUrl); await cdp.ready; return cdp; });
      }
    } catch (_) {
      failures++;
      if (connected && failures >= 3) { log("Alchemy closed"); process.exit(0); }
      if (!connected && Date.now() - startedAt > 60_000) { console.error("[inject] Alchemy unreachable for 60 s"); process.exit(1); }
    }
    await sleep(1500);
  }
}
