// A-Toolbox updates its own engine (core/, macos/run.sh, windows/run.mjs, apps.json...). When a newer release exists on GitHub, the files of
// its tag are downloaded into <data>/engine/<version>/ and used at the next start (see macos/launcher.sh and windows/launcher.mjs, which also go
// back to the previous engine if the new one does not work).
//   - only a published release counts: work in progress on the main branch is never installed;
//   - HTTPS, from the A-Toolbox repository only, without redirection, and only the kinds of files listed below;
//   - each file must have the checksum given by engine.json and pass a syntax check;
//   - same opt-out as the updates of the apps.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { compareVersions } from "./update.mjs";

const REPO = "BriocheMasquee/a-toolbox";
export const DOWNLOAD_PAGE = `https://github.com/${REPO}/releases/latest`;
const WEEK = 7 * 24 * 3600 * 1000;
export const ENGINE_FILE = /^(VERSION|apps\.json|core\/[\w-]+\.mjs|macos\/run\.sh|windows\/[\w-]+\.mjs)$/;
export const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

// Returns { installed: version }, { download: version } when the app itself must be downloaded again, or null.
export async function selfUpdate({ root, shell, dataDir, now = Date.now(), timeoutMs = 10_000, log = () => {},
  api = `https://api.github.com/repos/${REPO}/releases/latest`, raw = `https://raw.githubusercontent.com/${REPO}/` }) {
  if (process.env.AL_NO_UPDATE === "1" || fs.existsSync(path.join(dataDir, "no-auto-update"))) return null;
  const engines = path.join(dataDir, "engine");
  let tmp = null;
  try {
    const current = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
    const get = async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "error" });
      if (!res.ok) throw Object.assign(new Error("HTTP " + res.status), { status: res.status });
      return Buffer.from(await res.arrayBuffer());
    };
    let release;
    try { release = JSON.parse(await get(api)); } catch (e) { if (e.status === 404) return null; throw e; } // no release yet
    const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
    if (!version || compareVersions(version, current) <= 0) return null;
    const dest = path.join(engines, version);
    if (fs.existsSync(path.join(dest, "ready"))) return null; // already there (waiting for the next start, or left aside)

    const base = `${raw}v${version}/`;
    const manifest = JSON.parse(await get(base + "engine.json"));
    if (manifest.version !== version) throw new Error("engine.json is for " + manifest.version);
    if (manifest.shell > shell) {
      const memory = path.join(dataDir, "announced-version.json");
      let last = {};
      try { last = JSON.parse(fs.readFileSync(memory, "utf8")) || {}; } catch (_) {}
      if (last.version === version && now - last.at < WEEK) return null;
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(memory, JSON.stringify({ version, at: now }));
      log(`A-Toolbox ${version} needs a new download`);
      return { download: version };
    }
    const files = Object.entries(manifest.files);
    for (const need of ["VERSION", "apps.json", "core/inject.mjs", "macos/run.sh", "windows/run.mjs"]) if (!manifest.files[need]) throw new Error(need + " is missing");
    tmp = path.join(engines, ".tmp-" + process.pid);
    for (const [name, sum] of files) {
      if (!ENGINE_FILE.test(name)) throw new Error("unexpected file " + name);
      const content = await get(base + name);
      if (sha256(content) !== sum) throw new Error("wrong checksum for " + name);
      const file = path.join(tmp, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
      const check = name.endsWith(".mjs") ? [process.execPath, "--check", file] : name.endsWith(".sh") && process.platform !== "win32" ? ["/bin/bash", "-n", file] : null;
      if (check && spawnSync(check[0], check.slice(1)).status !== 0) throw new Error("syntax error in " + name);
    }
    JSON.parse(fs.readFileSync(path.join(tmp, "apps.json"), "utf8"));
    if (fs.readFileSync(path.join(tmp, "VERSION"), "utf8").trim() !== version) throw new Error("VERSION does not match");
    fs.writeFileSync(path.join(tmp, "ready"), "");
    fs.rmSync(dest, { recursive: true, force: true }); // an unfinished copy
    fs.renameSync(tmp, dest);
    // Keep the engine that runs now, as a fallback, and the new one.
    for (const d of fs.readdirSync(engines)) if (/^\d+\.\d+\.\d+$/.test(d) && d !== version && d !== current) fs.rmSync(path.join(engines, d), { recursive: true, force: true });
    log(`A-Toolbox ${version} is ready for the next start (this one is ${current})`);
    return { installed: version };
  } catch (e) {
    log(`A-Toolbox: update impossible (${e.name === "TimeoutError" ? "timeout" : e.message})`);
    return null;
  } finally { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); }
}
