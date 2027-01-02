// Chooses which copy of each app the launcher injects: the one embedded in the launcher, the one cached by a
// previous launch, or the latest one published in the app's own GitHub repository. Each app is handled alone:
// a problem with one never affects the others.
//
// Safety rules, because the downloaded code runs inside the user's Alchemy session:
//   - HTTPS only, from the BriocheMasquee repositories on raw.githubusercontent.com, without redirection
//     (tests may pass an http://127.0.0.1 address);
//   - the file must look like the expected userscript (header, @name, x.y.z @version), have a plausible size
//     and parse as JavaScript (it is parsed, never run, before being accepted);
//   - it is only used if its version is strictly higher than the embedded and cached ones;
//   - any problem (offline, 404, timeout...) falls back to the best local copy;
//   - opt-out: AL_NO_UPDATE=1, or an empty file named "no-auto-update" in the data folder.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const MIN_SIZE = 5_000;
const MAX_SIZE = 3_000_000;

export const versionOf = (source) => /^\/\/ @version\s+(\S+)/m.exec(source)?.[1] ?? null;
export const nameOf = (source) => /^\/\/ @name\s+(.+?)\s*$/m.exec(source)?.[1] ?? null;

// 2.10.0 > 2.9.0; anything that is not a number counts as 0.
export function compareVersions(a, b) {
  const parts = (v) => String(v ?? "0").split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pa = parts(a), pb = parts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Returns null if the text is acceptable for this app, otherwise the reason it is refused.
export function validateScript(source, app) {
  if (typeof source !== "string") return "not text";
  if (source.length < MIN_SIZE || source.length > MAX_SIZE) return `unexpected size (${source.length})`;
  if (!source.startsWith("// ==UserScript==")) return "no userscript header";
  if (nameOf(source) !== app.name) return `@name is not ${app.name}`;
  if (!/^\d+\.\d+\.\d+$/.test(versionOf(source) ?? "")) return "@version missing or malformed";
  try { new vm.Script(source, { filename: app.id + ".user.js" }); } // parsed only, never run
  catch (e) { return "syntax error: " + e.message; }
  return null;
}

export function urlAllowed(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && u.host === "raw.githubusercontent.com" && u.pathname.startsWith("/BriocheMasquee/")) return true;
    return u.protocol === "http:" && u.hostname === "127.0.0.1"; // local test server only
  } catch (_) { return false; }
}

// Returns { id, name, version, source, from: "workshop"|"embedded"|"cache"|"GitHub", updated }, or null if no copy is usable.
export async function pickApp(app, { embeddedDir, dataDir, workshop = [], disabled = false, timeoutMs = 4000, log = () => {} }) {
  const say = (m) => log(`${app.name}: ${m}`);
  const cachePath = path.join(dataDir, "apps", app.id + ".user.js");
  let best = null;
  const consider = (source, from) => {
    const why = validateScript(source, app);
    if (why) { say(`${from} copy refused, ${why}`); return false; }
    const version = versionOf(source);
    if (best && compareVersions(version, best.version) <= 0) return false;
    best = { id: app.id, name: app.name, version, source, from, updated: false };
    return true;
  };
  // A work copy always wins, even over a higher number: the published one may be a lighter version of it.
  for (const s of workshop) if (s.name === app.name) consider(s.source, "workshop");
  if (best) return best;
  for (const [file, from] of [[path.join(embeddedDir, app.id + ".user.js"), "embedded"], [cachePath, "cache"]]) {
    try { consider(fs.readFileSync(file, "utf8"), from); } catch (e) { if (e.code !== "ENOENT") say(`${from} copy unreadable, ${e.message}`); }
  }
  if (disabled) return best;
  if (!urlAllowed(app.updateURL)) { say("update address refused: " + app.updateURL); return best; }
  try {
    const res = await fetch(app.updateURL, { signal: AbortSignal.timeout(timeoutMs), redirect: "error", headers: { "cache-control": "no-cache" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const remote = await res.text();
    const before = best?.version;
    if (consider(remote, "GitHub")) {
      best.updated = !!before;
      say(`${best.version} downloaded${before ? ", replaces " + before : ""}`);
      try {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        const tmp = cachePath + ".tmp-" + process.pid;
        fs.writeFileSync(tmp, remote);
        fs.renameSync(tmp, cachePath);
      } catch (e) { say("could not be kept for next time, " + e.message); }
    }
  } catch (e) { say(`update check impossible (${e.name === "TimeoutError" ? "timeout" : e.message})`); }
  return best;
}

export async function pickApps(apps, options) {
  const disabled = options.disabled || process.env.AL_NO_UPDATE === "1" || fs.existsSync(path.join(options.dataDir, "no-auto-update"));
  if (disabled) options.log?.("automatic updates are off");
  const picked = await Promise.all(apps.map((app) => pickApp(app, { ...options, disabled })));
  return picked.filter(Boolean);
}
