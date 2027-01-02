// For whoever writes the apps: "workshop.txt" in the data folder gives the addresses of work folders, one per line.
// At each start, the *.user.js scripts and the A-Translator dictionaries (*.json) they hold are used: a script of
// the list always replaces the published one, the rest when it is at least as recent as the other copies. Nothing is copied nor downloaded. Without this file, nothing here does anything.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compareVersions, nameOf, versionOf } from "./update.mjs";

const MAX_SIZE = 8_000_000;
export const isDictionary = (d) => !!d && typeof d === "object" && !!d.meta && typeof d.meta.id === "string" && !!d.meta.dictVersion
  && !!d.entries && typeof d.entries === "object" && !Array.isArray(d.entries);

// Returns { scripts: [{ file, name, version, source }], dictionaries: [{ meta, entries }] }, the best of each only.
export function readWorkshop(dataDir, log = () => {}) {
  let folders;
  try { folders = fs.readFileSync(path.join(dataDir, "workshop.txt"), "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")); }
  catch (e) { if (e.code !== "ENOENT") log("workshop.txt unreadable: " + e.message); return { scripts: [], dictionaries: [] }; }
  const scripts = new Map(), dictionaries = new Map();
  // The highest version, and for the same version the file changed last
  const keep = (map, key, item) => {
    const old = map.get(key), d = old ? compareVersions(item.version, old.version) : 1;
    if (d > 0 || (d === 0 && item.changed > old.changed)) map.set(key, item);
  };
  for (const line of folders) {
    const folder = line.replace(/^~(?=\/|\\|$)/, os.homedir());
    let files;
    try { files = fs.readdirSync(folder).sort(); } catch (e) { log(`workshop: ${folder} unreadable, ${e.code || e.message}`); continue; }
    for (const file of files) {
      if (file.startsWith(".") || !/\.(user\.js|json)$/.test(file)) continue;
      try {
        const full = path.join(folder, file), stat = fs.statSync(full);
        if (!stat.isFile() || stat.size > MAX_SIZE) continue;
        const source = fs.readFileSync(full, "utf8"), changed = stat.mtimeMs;
        if (file.endsWith(".user.js")) {
          const name = nameOf(source), version = versionOf(source);
          if (name && version) keep(scripts, name, { file, name, version, source, changed });
        } else {
          const d = JSON.parse(source);
          if (isDictionary(d)) keep(dictionaries, d.meta.id, { meta: d.meta, entries: d.entries, version: String(d.meta.dictVersion), changed });
        }
      } catch (e) { log(`workshop: ${file} unreadable, ${e.message}`); }
    }
  }
  return { scripts: [...scripts.values()], dictionaries: [...dictionaries.values()].map(({ meta, entries }) => ({ meta, entries })) };
}

// Personal scripts of the data folder and of the workshop: one of each name, the most recent. The apps of the list are not among them.
export function mergePersonal(personal, scripts, appNames) {
  const out = [...personal];
  for (const s of scripts) {
    if (appNames.includes(s.name)) continue;
    const mine = { id: "personal:" + s.file, name: s.file, version: s.version, source: s.source };
    const i = out.findIndex((p) => nameOf(p.source) === s.name);
    if (i < 0) out.push(mine);
    else if (compareVersions(s.version, out[i].version) >= 0) out[i] = mine;
  }
  return out;
}

// Evaluated in the page before the apps start: refreshes the dictionaries already installed in A-Translator, active or
// not. It never adds one, never touches the personal edits (they have their own pack), never goes back to an older version.
export const dictionarySync = (dictionaries, origin) => `(() => {
  if (location.origin !== ${JSON.stringify(origin)}) return null;
  const KEY = "__alchemy_translate_dict_packs__", done = [];
  try {
    const packs = JSON.parse(localStorage.getItem(KEY) || "{}");
    const newer = (a, b) => { const x = String(a).split("."), y = String(b).split("."); for (let i = 0; i < 4; i++) { const d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (d) return d; } return 0; };
    for (const { meta, entries } of ${JSON.stringify(dictionaries).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")}) {
      const pack = Object.hasOwn(packs, meta.id) ? packs[meta.id] : null;
      if (!pack || !pack.meta || pack.meta.type === "user" || newer(meta.dictVersion, pack.meta.dictVersion || "0") < 0) continue;
      const clean = {};
      for (const [k, v] of Object.entries(entries)) { const a = String(k).trim().toLowerCase(), b = String(v || "").trim(); if (a && b) clean[a] = b; }
      const old = pack.entries || {}, keys = Object.keys(clean);
      if (keys.length === Object.keys(old).length && keys.every((k) => old[k] === clean[k]) && pack.meta.dictVersion === meta.dictVersion) continue;
      packs[meta.id] = { ...pack, meta: { ...pack.meta, ...meta, importedAt: new Date().toISOString() }, entries: clean };
      done.push(meta.id + " " + meta.dictVersion + " (" + keys.length + ")");
    }
    if (done.length) localStorage.setItem(KEY, JSON.stringify(packs));
  } catch (e) { return "dictionaries not refreshed: " + e.message; }
  return done.length ? "dictionaries refreshed: " + done.join(", ") : null;
})()`;
