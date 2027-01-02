#!/usr/bin/env node
// Writes engine.json, the list of the engine's files with their checksums. Run it before each commit that changes them.
//   node tools/make-manifest.mjs [--check]     --check: only tells whether engine.json is up to date
import fs from "node:fs";
import { sha256, ENGINE_FILE } from "../core/self-update.mjs";

const at = (f) => new URL("../" + f, import.meta.url);
const modules = (folder) => fs.readdirSync(at(folder)).filter((f) => f.endsWith(".mjs")).sort().map((f) => folder + "/" + f);
const FIXED = ["windows/launcher.mjs", "windows/build.mjs"]; // not part of the engine
const files = ["VERSION", "apps.json", ...modules("core"), "macos/run.sh", ...modules("windows").filter((f) => !FIXED.includes(f))];
for (const f of files) if (!ENGINE_FILE.test(f)) throw new Error("name not accepted by the updater: " + f);
const text = JSON.stringify({
  version: fs.readFileSync(at("VERSION"), "utf8").trim(),
  shell: 1, // lowest AL_SHELL (macos/launcher.sh, windows/launcher.mjs) able to run this engine
  files: Object.fromEntries(files.map((f) => [f, sha256(fs.readFileSync(at(f)))]))
}, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (!fs.existsSync(at("engine.json")) || fs.readFileSync(at("engine.json"), "utf8") !== text) { console.error("engine.json is out of date: node tools/make-manifest.mjs"); process.exit(1); }
} else fs.writeFileSync(at("engine.json"), text);
