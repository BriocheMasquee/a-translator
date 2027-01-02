#!/usr/bin/env node
// Builds dist/A-Toolbox-Windows-<version>.zip, on any system.
//   node windows/build.mjs [folder with <id>.user.js files]     without a folder, the published apps are embedded
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, ".."), dist = path.join(root, "dist");
const tool = (name, ...args) => execFileSync(process.execPath, [path.join(root, "tools", name), ...args], { stdio: "inherit" });
const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
const out = path.join(dist, "windows", "A-Toolbox"), app = path.join(out, "app"), zip = path.join(dist, `A-Toolbox-Windows-${version}.zip`);

tool("make-manifest.mjs", "--check");
fs.rmSync(path.join(dist, "windows"), { recursive: true, force: true });
fs.mkdirSync(path.join(app, "apps"), { recursive: true });
tool("collect-apps.mjs", path.join(app, "apps"), ...process.argv.slice(2, 3));
for (const file of ["VERSION", "apps.json", ...Object.keys(JSON.parse(fs.readFileSync(path.join(root, "engine.json"), "utf8")).files)]) {
  if (file.startsWith("macos/")) continue;
  fs.mkdirSync(path.dirname(path.join(app, "engine", file)), { recursive: true });
  fs.copyFileSync(path.join(root, file), path.join(app, "engine", file));
}
for (const f of ["launcher.mjs", "a-toolbox.ico"]) fs.copyFileSync(path.join(here, f), path.join(app, f));
// Windows' own tools want CRLF, and a mark at the start of texts with accents.
const text = (from, to, mark = "") => fs.writeFileSync(to, mark + fs.readFileSync(path.join(here, from), "utf8").replace(/^\uFEFF/, "").replace(/\r?\n/g, "\r\n"));
text("install.ps1", path.join(app, "install.ps1"), "\uFEFF");
text("README.txt", path.join(out, "README.txt"), "\uFEFF");
for (const f of ["Install.cmd", "Uninstall.cmd"]) text(f, path.join(out, f));
fs.rmSync(zip, { force: true });
if (process.platform === "win32") execFileSync("tar", ["-a", "-cf", zip, "A-Toolbox"], { cwd: path.dirname(out) });
else execFileSync("zip", ["-qrX", zip, "A-Toolbox"], { cwd: path.dirname(out) });
console.log("Built: " + zip);
