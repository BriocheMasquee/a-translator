#!/usr/bin/env node
// Gathers the copies of the apps embedded in the launcher:  node collect-apps.mjs <destination> [folder with <id>.user.js files]
// An app absent from that folder, or all of them when no folder is given, is taken from its published address.
import fs from "node:fs";
import path from "node:path";
import { validateScript, versionOf } from "../core/update.mjs";

const [dest, from] = process.argv.slice(2);
for (const app of JSON.parse(fs.readFileSync(new URL("../apps.json", import.meta.url), "utf8"))) {
  const file = app.id + ".user.js";
  const local = from && path.join(from, file);
  let source;
  if (local && fs.existsSync(local)) source = fs.readFileSync(local, "utf8");
  else {
    const res = await fetch(app.updateURL);
    if (!res.ok) throw new Error(`${app.name}: HTTP ${res.status}`);
    source = await res.text();
  }
  const why = validateScript(source, app);
  if (why) throw new Error(`${app.name}: ${why}`);
  fs.writeFileSync(path.join(dest, file), source);
  console.log(`${app.name} ${versionOf(source)} (${local && fs.existsSync(local) ? "local" : "published"})`);
}
