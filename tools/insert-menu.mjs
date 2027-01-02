#!/usr/bin/env node
// Copies the shared "A-Toolbox" menu (shared/menu.js) into userscripts, between its two marker lines:
//   node tools/insert-menu.mjs <file.user.js>...
import fs from "node:fs";
const block = fs.readFileSync(new URL("../shared/menu.js", import.meta.url), "utf8").trimEnd();
for (const file of process.argv.slice(2)) {
  const text = fs.readFileSync(file, "utf8");
  const a = text.indexOf('  // ===== "A-Toolbox" menu'), end = '  // ===== end of "A-Toolbox" menu =====', b = text.indexOf(end);
  if (a < 0 || b < a) throw new Error("markers not found in " + file);
  fs.writeFileSync(file, text.slice(0, a) + block + text.slice(b + end.length));
}
