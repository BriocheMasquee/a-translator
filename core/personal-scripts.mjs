// Personal userscripts: every *.user.js file of the "personal-scripts" folder is injected next to the apps.
// They are never downloaded nor updated. A copy of an app of the list is skipped: it would run twice.
import fs from "node:fs";
import path from "node:path";
import { nameOf, versionOf } from "./update.mjs";

export function readPersonalScripts(dir, appNames = [], log = () => {}) {
  let files;
  try { files = fs.readdirSync(dir); }
  catch (e) { if (e.code !== "ENOENT") log("personal scripts folder unreadable: " + e.message); return []; }
  const out = [];
  for (const file of files.sort()) {
    if (file.startsWith(".") || !file.endsWith(".user.js")) continue;
    try {
      const source = fs.readFileSync(path.join(dir, file), "utf8");
      if (appNames.includes(nameOf(source))) { log(`${file} skipped: ${nameOf(source)} is already in the launcher`); continue; }
      out.push({ id: "personal:" + file, name: file, version: versionOf(source) || "?", source });
    } catch (e) { log(`${file} unreadable: ${e.message}`); }
  }
  return out;
}
