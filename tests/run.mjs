// node tests/run.mjs   Tests outside Alchemy: updates, messages, injection into a real Chromium, and launcher.sh with false commands.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import http from "node:http";
import { spawn, spawnSync, execSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { pickApps, urlAllowed, compareVersions } from "../core/update.mjs";
import { selfUpdate, sha256 } from "../core/self-update.mjs";
import { readPersonalScripts } from "../core/personal-scripts.mjs";
import { readWorkshop, mergePersonal } from "../core/workshop.mjs";
import { TEXTS, normalizeLanguage, message } from "../core/messages.mjs";
import { Cdp } from "../core/cdp.mjs"; import { payload } from "../core/payload.mjs";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((f) => fs.existsSync(f));
let ko = 0; const ok = (n, c, x = "") => { if (!c) ko++; console.log(c ? "ok  " : "FAIL", n, c ? "" : x); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "al-"));
const dir = (n) => { const d = path.join(tmp, n); fs.mkdirSync(d, { recursive: true }); return d; };
const script = (name, v, body = "") => `// ==UserScript==\n// @name         ${name}\n// @version      ${v}\n// ==/UserScript==\n${body}\n//${"x".repeat(6000)}\n`;
const run1 = (k) => `(window.runs = window.runs || []).push("${k} " + GM_info.script.version + " " + document.readyState);`;

// A small web server: the "GitHub" files and a page playing Alchemy.
const remote = {};
const srv = http.createServer((q, r) => {
  if (q.url.startsWith("/gh/")) { const s = remote[q.url.slice(4)]; if (s === "slow") return; if (s?.startsWith("->")) { r.writeHead(302, { location: s.slice(2) }); return r.end(); } r.writeHead(s ? 200 : 404); return r.end(s || ""); }
  r.writeHead(200, { "content-type": "text/html" }); r.end("<body>page</body>");
}); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${srv.address().port}`;
const apps = [{ id: "one", name: "App One", updateURL: base + "/gh/one" }, { id: "two", name: "App Two", updateURL: base + "/gh/two" }];
const emb = dir("emb"); const put = (d, id, s) => fs.writeFileSync(path.join(d, id + ".user.js"), s);
put(emb, "one", script("App One", "1.2.0", run1("one"))); put(emb, "two", script("App Two", "1.0.0", run1("two")));
const pick = async (n, o = {}) => (await pickApps(apps, { embeddedDir: emb, dataDir: dir(n), timeoutMs: 400, ...o })).map((a) => `${a.id} ${a.version} ${a.from}${a.updated ? " updated" : ""}`).join(", ");

ok("versions", compareVersions("2.10.0", "2.9.9") === 1 && compareVersions("1.0.0", "1.0.0") === 0);
ok("addresses", urlAllowed("https://raw.githubusercontent.com/BriocheMasquee/x/main/a.js") && !urlAllowed("https://raw.githubusercontent.com/other/x/main/a.js") && !urlAllowed("http://raw.githubusercontent.com/BriocheMasquee/x") && !urlAllowed("https://raw.githubusercontent.com/BriocheMasquee/../other/a.js") && !urlAllowed("https://evil.com/BriocheMasquee/"));
const expect = async (n, want, d, o) => { const got = await pick(d, o); ok(n, got === want, got); };
await expect("nothing online", "one 1.2.0 embedded, two 1.0.0 embedded", "d1");
remote.one = script("App One", "1.3.0", run1("one"));
await expect("one app updated alone", "one 1.3.0 GitHub updated, two 1.0.0 embedded", "d2");
delete remote.one; await expect("kept offline", "one 1.3.0 cache, two 1.0.0 embedded", "d2");
remote.one = script("App One", "1.1.0"); await expect("older version ignored", "one 1.2.0 embedded, two 1.0.0 embedded", "d3");
remote.one = script("App Two", "9.0.0"); remote.two = script("App Two", "9.0.0", "let = ;");
await expect("wrong name and syntax error refused", "one 1.2.0 embedded, two 1.0.0 embedded", "d4");
remote.one = "->" + base + "/gh/three"; remote.three = script("App One", "9.0.0"); remote.two = "slow";
await expect("redirection and timeout refused", "one 1.2.0 embedded, two 1.0.0 embedded", "d5");
remote.one = script("App One", "2.0.0"); delete remote.two; fs.writeFileSync(path.join(dir("d6"), "no-auto-update"), "");
await expect("updates switched off", "one 1.2.0 embedded, two 1.0.0 embedded", "d6"); delete remote.one;
fs.mkdirSync(path.join(dir("d7"), "apps")); fs.writeFileSync(path.join(tmp, "d7/apps/one.user.js"), "garbage");
await expect("damaged cache ignored", "one 1.2.0 embedded, two 1.0.0 embedded", "d7");

// What is evaluated in the pages: a name for the browser's tools, and measures only when a personal script reads them.
const wrapped = payload({ id: "personal:my script.user.js", name: "X", version: "1", source: "//x" }, "https://x");
ok("payload: named, not timed", wrapped.endsWith("\n//# sourceURL=a-toolbox/my_script.js") && !wrapped.includes("performance"), wrapped.slice(-60));
ok("payload: launcher version", payload({ id: "a", name: "X", version: "1", source: "" }, "https://x", { launcher: "3.0.0" }).includes('done.launcher = "3.0.0"'));
ok("payload: timed", payload({ id: "a", name: "X", version: "1", source: "" }, "https://x", { timed: true }).includes("performance.now()"));

// The engine's own update: false releases served from a folder of texts.
const ENG = () => ({ VERSION: "1.1.0\n", "apps.json": "[]", "core/inject.mjs": "console.log(1);", "macos/run.sh": "#!/bin/bash\necho \"new engine $*\" >> \"$HOME/calls\"\n", "windows/run.mjs": "console.log(1);" });
const publish = (v, files = ENG(), more = {}) => { for (const k of Object.keys(remote)) if (k.startsWith("raw/") || k === "rel") delete remote[k];
  remote.rel = JSON.stringify({ tag_name: "v" + v }); for (const [f, t] of Object.entries(files)) remote[`raw/v${v}/${f}`] = t;
  remote[`raw/v${v}/engine.json`] = JSON.stringify({ version: v, shell: 1, files: Object.fromEntries(Object.entries(files).map(([f, t]) => [f, sha256(t)])), ...more }); };
const cur = dir("cur"); fs.writeFileSync(cur + "/VERSION", "1.0.0\n"); let why = "";
const upd = async (d, o = {}) => { why = ""; const r = await selfUpdate({ root: cur, shell: 1, dataDir: dir(d), api: base + "/gh/rel", raw: base + "/gh/raw/", timeoutMs: 400, log: (m) => (why = m), ...o }); return JSON.stringify(r); };
const none = (d) => !fs.existsSync(path.join(tmp, d, "engine")) || !fs.readdirSync(path.join(tmp, d, "engine")).length;
ok("self-update: no release", await upd("s1") === "null" && !why);
publish("1.0.0"); ok("self-update: same version", await upd("s1") === "null" && !why);
publish("1.1.0"); fs.mkdirSync(path.join(dir("s1"), "engine/0.9.0"), { recursive: true });
ok("self-update: installed, old ones removed", await upd("s1") === '{"installed":"1.1.0"}' && fs.readdirSync(tmp + "/s1/engine").join() === "1.1.0" && fs.existsSync(tmp + "/s1/engine/1.1.0/ready"), why);
ok("self-update: not downloaded twice", await upd("s1") === "null" && !why);
for (const [n, f] of [["wrong checksum", () => { publish("1.1.0"); remote["raw/v1.1.0/core/inject.mjs"] = "alert(1)"; }], ["syntax error", () => publish("1.1.0", { ...ENG(), "core/inject.mjs": "let = ;" })], ["shell syntax error", () => publish("1.1.0", { ...ENG(), "macos/run.sh": "if" })],
  ["unexpected file", () => publish("1.1.0", { ...ENG(), "../evil.sh": "x" })], ["missing file", () => { const e = ENG(); delete e["macos/run.sh"]; publish("1.1.0", e); }], ["other version", () => publish("1.1.0", ENG(), { version: "1.2.0" })], ["VERSION mismatch", () => publish("1.1.0", { ...ENG(), VERSION: "1.0.5" })], ["interrupted", () => { publish("1.1.0"); remote["raw/v1.1.0/macos/run.sh"] = "slow"; }]]) { f(); ok("self-update refused: " + n, await upd("s2") === "null" && why && none("s2"), why); }
publish("1.1.0"); ok("self-update: switched off", await upd("d6") === "null" && none("d6"));
publish("1.1.0", ENG(), { shell: 2 }); const t0 = Date.now(), day = 864e5, said = []; for (const n of [0, 1, 8]) said.push(await upd("s3", { now: t0 + n * day }));
ok("self-update: new app needed, a link once a week", said.join() === '{"download":"1.1.0"},null,{"download":"1.1.0"}' && none("s3"), said.join());
ok("engine.json up to date", spawnSync(process.execPath, [path.join(ROOT, "tools/make-manifest.mjs"), "--check"]).status === 0);

const pd = dir("perso"); put(pd, "copy", script("App One", "9.9.9")); put(pd, "mine", script("Mine", "0.1.0", run1("mine"))); fs.writeFileSync(path.join(pd, "note.txt"), "");
ok("personal scripts, copy of an app skipped", readPersonalScripts(pd, ["App One"]).map((s) => s.name).join() === "mine.user.js" && !readPersonalScripts(path.join(tmp, "none")).length);
// Work folders of whoever writes the apps
const wa = dir("work-a"), wb = dir("work-b"), wd = dir("work-data"), dico = (id, v, e = { Hello: "Bonjour" }) => JSON.stringify({ meta: { id, dictVersion: v }, entries: e });
ok("workshop: nothing without workshop.txt", JSON.stringify(readWorkshop(wd)) === '{"scripts":[],"dictionaries":[]}');
put(wa, "mine", script("Mine", "0.2.0")); put(wb, "mine", script("Mine", "0.1.5")); put(wb, "one", script("App One", "3.0.0")); put(wa, "fresh", script("Fresh", "0.0.1"));
fs.writeFileSync(wa + "/fr-1.json", dico("b", "1.2")); fs.writeFileSync(wb + "/fr-2.json", dico("b", "1.10")); fs.writeFileSync(wb + "/broken.json", "{"); fs.writeFileSync(wb + "/other.json", "[1]");
fs.writeFileSync(wd + "/workshop.txt", `# my folders\n${wa}\n${wb}\n${tmp}/none\n`);
const wl = [], work = readWorkshop(wd, (m) => wl.push(m));
ok("workshop: best of each, bad files and folders skipped", work.scripts.map((s) => s.name + s.version).sort().join() === "App One3.0.0,Fresh0.0.1,Mine0.2.0" && work.dictionaries.map((d) => d.meta.id + d.meta.dictVersion).join() === "b1.10" && wl.length === 2, wl.join("|"));
ok("workshop: personal scripts", mergePersonal(readPersonalScripts(pd, ["App One"]), work.scripts, ["App One"]).map((s) => s.name + s.version).join() === "mine.user.js0.2.0,fresh.user.js0.0.1");
ok("workshop: an older one is not used", mergePersonal([{ id: "x", name: "mine", version: "0.3.0", source: script("Mine", "0.3.0") }], work.scripts, ["App One", "Fresh"]).map((s) => s.version).join() === "0.3.0");
{ const only = [apps[0]], o = { embeddedDir: emb, dataDir: dir("work-app"), disabled: true }, at = async (v) => (await pickApps(only, { ...o, workshop: [{ name: only[0].name, source: script(only[0].name, v) }] })).map((a) => a.version + a.from).join();
  const own = (await pickApps(only, o))[0].version; ok("workshop: its copy of an app always wins", await at("99.0.0") === "99.0.0workshop" && await at(own) === own + "workshop" && await at("0.0.1") === "0.0.1workshop", await at("0.0.1"));
  // A lighter version, published or kept from before with a higher number, never takes its place
  fs.mkdirSync(path.join(o.dataDir, "apps"), { recursive: true }); fs.writeFileSync(path.join(o.dataDir, "apps", only[0].id + ".user.js"), script(only[0].name, "98.0.0"));
  let asked = 0; const online = http.createServer((q, r) => { asked++; r.end(script(only[0].name, "99.0.0")); }); await new Promise((r) => online.listen(0, "127.0.0.1", r));
  const live = { ...o, disabled: false }, listed = [{ ...only[0], updateURL: `http://127.0.0.1:${online.address().port}/a.user.js` }];
  const mine = await pickApps(listed, { ...live, workshop: [{ name: only[0].name, source: script(only[0].name, "1.0.0") }] });
  ok("workshop: a higher published version does not replace it", mine[0].version + mine[0].from === "1.0.0workshop" && !mine[0].updated && asked === 0, mine[0].version + mine[0].from);
  const bad = await pickApps(listed, { ...live, workshop: [{ name: only[0].name, source: "broken" }] });
  ok("workshop: an unusable copy falls back to the published one", bad[0].version + bad[0].from === "99.0.0GitHub", bad[0].version + bad[0].from); online.close(); }
const keys = Object.keys(TEXTS.en).join(); ok("all texts in all languages", Object.values(TEXTS).every((t) => Object.keys(t).join() === keys && Object.values(t).every(Boolean)));
ok("languages", ["fr", "fr-CA", "pt-br", "PT", "xx", "", "und"].map(normalizeLanguage).join() === "fr,fr,pt_br,pt_br,en,en,en" && message("updated", "$& A", "fr") === "Mise à jour : $& A");

ok("Windows texts", !/Cmd|Applications/.test(message("notClosed", "", "en", "win32") + message("notFound", "", "en", "win32")) && message("cancel", "", "fr", "win32") === "Annuler" && /Cmd/.test(message("notClosed", "", "en", "darwin")));

// Windows: the steps of the launcher with a false Windows, and the choice of the engine. The rest is in tests/windows.mjs.
{ const { launch } = await import("../windows/flow.mjs"), { withoutApps } = await import("../windows/system.mjs");
  const flow = async (o = {}) => { const c = []; let after = o.after || 0; const say = (k) => async (t) => { c.push(k + ":" + t); return (o.answers || []).shift() ?? false; };
    const system = { findAlchemy: async () => o.exe ?? "A", chooseAlchemy: async () => { c.push("choose"); return o.chosen || ""; }, isRunning: async () => !!o.running, runsWithoutApps: async () => after > 0, quit: async () => { c.push("quit"); return o.quits ?? true; }, start: async (e) => { c.push("start " + e); if (o.fails) throw new Error("no"); } };
    const code = await launch({ system, inject: async () => { c.push("inject"); if (c.filter((x) => x === "inject").length > (o.after || 0)) after = 0; return 0; }, message: (k) => k, alert: say("alert"), ask: say("ask"), notify: say("notify"), engineOk: () => c.push("ok"), sleep: async () => {} }); return c.join() + "=" + code; };
  for (const [n, o, want] of [["normal", {}, "start A,inject=0"], ["not found", { exe: "" }, "ask:notFound,ok=1"], ["found by the user", { exe: "", chosen: "B", answers: [true] }, "ask:notFound,choose,start B,inject=0"],
    ["already open, refused", { running: true }, "ask:openedWithout,ok=0"], ["already open, accepted", { running: true, answers: [true] }, "ask:openedWithout,quit,start A,inject=0"], ["does not close", { running: true, answers: [true], quits: false }, "ask:openedWithout,quit,alert:notClosed,ok=1"],
    ["cannot start", { fails: true }, "start A,alert:cannotOpen=1"], ["updated itself", { after: 1, answers: [true] }, "start A,inject,ask:restarted,quit,start A,inject=0"], ["updated itself, refused", { after: 1 }, "start A,inject,ask:restarted=0"],
    ["keeps restarting", { after: 9, answers: [true, true, true] }, "start A,inject,ask:restarted,quit,start A,inject,ask:restarted,quit,start A,inject,ask:restarted,quit,start A,inject,notify:keepsRestarting=0"]]) { const got = await flow(o); ok("Windows: " + n, got === want, got); }
  ok("Windows: command lines", withoutApps("CMD:\"C:\\a\\Alchemy.exe\"") && !withoutApps("CMD:Alchemy.exe --remote-debugging-port=1\nCMD:Alchemy.exe --type=gpu-process\nCMD:") && !withoutApps(""));
  const w = dir("win"); fs.copyFileSync(path.join(ROOT, "windows/launcher.mjs"), w + "/launcher.mjs");
  const engine = (d, v, text, strikes = 0) => { fs.mkdirSync(d + "/windows", { recursive: true }); fs.writeFileSync(d + "/VERSION", v); fs.writeFileSync(d + "/ready", ""); fs.writeFileSync(d + "/windows/run.mjs", `console.log("${text}", process.env.AL_STARTS ? "strike" : "-");`); if (strikes) fs.writeFileSync(d + "/starts", "start\n".repeat(strikes)); };
  const pickEngine = (...a) => spawnSync(process.execPath, [w + "/launcher.mjs", ...a], { env: { ...process.env, AL_HIDDEN: "1", AL_DATA_DIR: w + "/data" }, encoding: "utf8" }).stdout.trim();
  engine(w + "/engine", "1.2.0", "own"); ok("Windows engine: its own", pickEngine() === "own -");
  engine(w + "/data/engine/1.10.0", "1.10.0", "new", 1); engine(w + "/data/engine/1.1.0", "1.1.0", "old"); const first = pickEngine("--check") + "," + pickEngine() + "," + pickEngine(); ok("Windows engine: newest, then left aside after two failures", first === "new -,new strike,own -", first); }

// Injection into a real browser, by port then by pipe.
put(emb, "two", script("App Two", "1.0.0", "throw new Error('boom');")); // must not prevent the others
fs.writeFileSync(path.join(tmp, "apps.json"), JSON.stringify(apps));
const meta = (l) => `localStorage.setItem('__alchemy_translate_dict_packs__', JSON.stringify({a:{meta:{type:'system',lang:'es'}},b:{meta:{type:'core',lang:'${l}'}}}));localStorage.setItem('__alchemy_translate_active_pack_ids__','["a","b"]')`;
for (const mode of ["port", "pipe"]) {
  const data = dir("inj-" + mode); fs.cpSync(pd, path.join(data, "personal-scripts"), { recursive: true });
  const wdir = dir("inj-work-" + mode); fs.writeFileSync(path.join(wdir, "fr.json"), dico("b", "2.0", { "Hello ": "Olá", Empty: "" })); fs.writeFileSync(path.join(wdir, "new.json"), dico("never-installed", "1.0")); fs.writeFileSync(path.join(data, "workshop.txt"), wdir);
  const port = 21000 + Math.floor(Math.random() * 9000);
  const flags = ["--headless=new", "--no-first-run", "--user-data-dir=" + dir("prof-" + mode), base + "/library"];
  const env = { ...process.env, AL_DATA_DIR: data, AL_APPS_JSON: path.join(tmp, "apps.json"), AL_LANGUAGE_MS: "300", AL_STARTS: path.join(data, "starts") }; fs.writeFileSync(env.AL_STARTS, "start\n");
  let chrome, args = [path.join(ROOT, "core/inject.mjs"), "--origin", base];
  if (mode === "port") { chrome = spawn(CHROME, ["--remote-debugging-port=" + port, ...flags], { stdio: "ignore" }); args.push(port, emb); }
  else { for (const f of ["--remote-debugging-port=" + port, ...flags]) args.push("--pipe-arg", f); args.push("--pipe-app", CHROME, emb); }
  let out = ""; const inj = spawn(process.execPath, args.map(String), { env }); inj.stdout.on("data", (d) => (out += d)); inj.stderr.on("data", (d) => (out += d));
  const ended = new Promise((r) => inj.on("exit", r));
  let t; for (let i = 0; i < 60 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page" && x.url.startsWith(base)); } catch (_) {} }
  if (!t) { ok(mode + ": page found", false, out); inj.kill(); chrome?.kill(); continue; }
  await sleep(3000);
  const c = new Cdp(t.webSocketDebuggerUrl); await c.ready; const ev = async (e) => (await c.send("Runtime.evaluate", { expression: e, returnByValue: true })).result.value;
  const want = "one 1.2.0,mine 0.1.0", runs = async () => ((await ev("(window.runs||[]).join()")) || "").replace(/ (interactive|complete|loading)/g, "");
  ok(mode + ": apps injected once, a failing one isolated", (await runs()) === want, await runs() + out);
  await ev(meta("pt-br") + ";location.reload()"); await sleep(1500);
  const pk = await ev("localStorage.getItem('__alchemy_translate_dict_packs__')"), pj = JSON.parse(pk || "{}");
  ok(mode + ": installed dictionary refreshed, no other added", Object.keys(pj).join() === "a,b" && JSON.stringify(pj.b.entries) === '{"hello":"Olá"}' && pj.b.meta.lang === "pt-br" && pj.b.meta.dictVersion === "2.0" && !pj.a.entries, pk);
  await ev("(()=>{const k='__alchemy_translate_dict_packs__',p=JSON.parse(localStorage.getItem(k));p.b.meta.dictVersion='2.1';p.b.entries={x:'y'};localStorage.setItem(k,JSON.stringify(p));location.reload()})()"); await sleep(1500);
  ok(mode + ": newer dictionary left alone", (await ev("JSON.parse(localStorage.getItem('__alchemy_translate_dict_packs__')).b.entries.x")) === "y");
  ok(mode + ": start confirmed", !fs.existsSync(env.AL_STARTS));
  ok(mode + ": again after a reload", (await runs()) === want, await runs());
  ok(mode + ": language remembered", fs.existsSync(data + "/language") && fs.readFileSync(data + "/language", "utf8") === "pt_br", out);
  await ev("localStorage.setItem('__brioche_apps_off__','[\"a-translator\"]')"); await sleep(1000);
  ok(mode + ": English when A-Translator is off", fs.readFileSync(data + "/language", "utf8") === "en");
  await ev("location.href='/game/abc/stream'"); await sleep(1200); ok(mode + ": nothing in the stream window", (await ev("window.runs===undefined&&location.pathname.endsWith('stream')")) === true);
  await ev(`location.href='${base.replace("127.0.0.1", "localhost")}/'`); await sleep(1200);
  c.close(); const b = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); const w = new Cdp(b.webSocketDebuggerUrl); await w.ready; w.send("Browser.close").catch(() => {});
  ok(mode + ": ends with the browser", (await Promise.race([ended, sleep(12000).then(() => "still there")])) === 0, out); inj.kill();
}

// launcher.sh with false Alchemy, dialogs and injector.
const res = dir("res"); dir("res/engine/macos"); fs.cpSync(path.join(ROOT, "core"), res + "/engine/core", { recursive: true }); fs.copyFileSync(path.join(ROOT, "macos/launcher.sh"), res + "/launcher.sh"); fs.copyFileSync(path.join(ROOT, "macos/run.sh"), res + "/engine/macos/run.sh"); for (const f of ["VERSION", "apps.json"]) fs.copyFileSync(path.join(ROOT, f), res + "/engine/" + f); dir("res/apps"); fs.writeFileSync(res + "/node-path", process.execPath);
const stubs = `S="$HOME/state"; say(){ echo "$*" >> "$HOME/calls"; }
notify(){ say "notify $1"; }; alert(){ say "alert $1"; }; ask(){ say "ask $1 / $2 / $3"; [ -f "$HOME/yes" ]; }
alchemy_installed(){ [ ! -f "$HOME/absent" ]; }; alchemy_running(){ [ -s "$S" ]; }; alchemy_running_without_apps(){ grep -q bare "$S" 2>/dev/null; }
quit_alchemy(){ say quit; [ -f "$HOME/stuck" ] && return 1; : > "$S"; }; open_alchemy(){ say open; echo apps > "$S"; }
run_injector(){ say inject; if [ -f "$HOME/restarts" ] && [ "$(grep -c inject "$HOME/calls")" -le "$(cat "$HOME/restarts")" ]; then echo bare > "$S"; else : > "$S"; fi; }`;
fs.writeFileSync(tmp + "/stubs.sh", stubs);
const sh = (n, files = {}, arg = []) => { const h = dir("h-" + n); for (const [k, v] of Object.entries(files)) fs.writeFileSync(path.join(h, k), v);
  const r = spawnSync("bash", [res + "/launcher.sh", ...arg], { env: { ...process.env, HOME: h, AL_TEST_STUBS: tmp + "/stubs.sh", AL_GRACE_SECONDS: "1", AL_DATA_DIR: path.join(h, "data") } });
  let calls = ""; try { calls = fs.readFileSync(h + "/calls", "utf8"); } catch (_) {} return { code: r.status, calls, short: calls.split("\n").map((l) => l.split(" ")[0]).filter(Boolean).join(), h }; };
let r = sh("normal"); ok("sh: normal start", r.short === "open,inject" && r.code === 0 && !fs.existsSync(r.h + "/Library/Caches/a-toolbox.pid"), r.calls);
r = sh("open-no", { state: "bare" }); ok("sh: already open, refused", r.short === "ask" && r.code === 0, r.calls);
r = sh("open-yes", { state: "bare", yes: "" }); ok("sh: already open, accepted", r.short === "ask,quit,open,inject", r.calls);
r = sh("stuck", { state: "bare", yes: "", stuck: "" }); ok("sh: does not close", r.short === "ask,quit,alert" && r.code === 1, r.calls);
r = sh("update", { restarts: "1", yes: "" }); ok("sh: restarts after an update", r.short === "open,inject,ask,quit,open,inject", r.calls);
r = sh("update-no", { restarts: "1" }); ok("sh: relaunch refused", r.short === "open,inject,ask", r.calls);
r = sh("loop", { restarts: "99", yes: "" }); ok("sh: at most 3 relaunches", r.calls.split("inject").length === 5 && /keeps restarting/.test(r.calls), r.calls);
r = sh("absent", { absent: "" }); ok("sh: Alchemy absent", r.short === "alert" && r.code === 1, r.calls);
fs.mkdirSync(tmp + "/h-fr/data", { recursive: true }); fs.writeFileSync(tmp + "/h-fr/data/language", "fr"); r = sh("fr", {}, ["--already"]); ok("sh: second double-click, in French", /déjà actif/.test(r.calls) && r.short === "notify", r.calls);
ok("sh: no mark left behind", !fs.existsSync(tmp + "/h-normal/Library/Caches/a-toolbox.opened"));
for (const [n, files, mark, want] of [["closed", {}, 1, "has just closed"], ["still open", { state: "apps" }, 1, "already running"], ["still starting", {}, 0, "already running"]]) {
  const h = "already-" + n.replace(" ", "-"); if (mark) { fs.mkdirSync(tmp + "/h-" + h + "/Library/Caches", { recursive: true }); fs.writeFileSync(tmp + "/h-" + h + "/Library/Caches/a-toolbox.opened", ""); }
  r = sh(h, files, ["--already"]); ok("sh: second double-click, Alchemy " + n, r.short === "notify" && r.calls.includes(want), r.calls); }
r = sh("check", {}, ["--check"]); ok("sh: check", r.code === 0 && /check ok/.test(fs.readFileSync(r.h + "/Library/Logs/A-Toolbox.log", "utf8")));
// Choice of the engine by launcher.sh
const eng = (h, v, run, extra = {}) => { const d = path.join(dir("h-" + h), "data/engine", v); fs.mkdirSync(d + "/macos", { recursive: true }); for (const [f, t] of Object.entries({ VERSION: v, ready: "", "macos/run.sh": run, ...extra })) fs.writeFileSync(path.join(d, f), t); return d; };
const NEW = 'echo "new $*" >> "$HOME/calls"; rm -f "$AL_STARTS"', BAD = 'echo bad >> "$HOME/calls"; exit 1';
eng("e1", "98.9.0", BAD); eng("e1", "98.10.0", NEW); eng("e1", "0.5.0", BAD); r = sh("e1"); ok("engine: newest used", r.short === "new", r.calls);
r = sh("e1", {}, ["--already"]); ok("engine: --already too, without a strike", /new --already/.test(r.calls) && !fs.existsSync(tmp + "/h-e1/data/engine/98.10.0/starts"), r.calls);
eng("e2", "0.9.0", BAD); r = sh("e2"); ok("engine: older than the app ignored", r.short === "open,inject", r.calls);
fs.rmSync(eng("e3", "99.0.0", BAD) + "/ready"); r = sh("e3"); ok("engine: unfinished ignored", r.short === "open,inject", r.calls);
eng("e4", "99.0.0", BAD); sh("e4"); sh("e4"); r = sh("e4"); ok("engine: left aside after two failures", r.short === "bad,bad,open,inject", r.calls);
eng("e5", "99.0.0", fs.readFileSync(path.join(ROOT, "macos/run.sh"), "utf8")); fs.cpSync(path.join(ROOT, "core"), tmp + "/h-e5/data/engine/99.0.0/core", { recursive: true }); fs.writeFileSync(tmp + "/h-e5/state", "bare"); r = sh("e5"); ok("engine: a refusal is not a failure", r.short === "ask" && !fs.existsSync(tmp + "/h-e5/data/engine/99.0.0/starts"), r.calls);
srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); console.log("failures", ko); process.exit(ko ? 1 : 0);
