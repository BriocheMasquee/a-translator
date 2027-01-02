// Everything the launcher asks Windows about Alchemy.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { powershell, windowsTool } from "../core/notice.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch (_) { return false; } };
// Paths come back in base64: the console would damage accents.
const readPath = async (script, options) => {
  const { out } = await powershell(`$p = & { ${script} }; if ($p) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]@($p)[0])) }`, {}, options);
  return Buffer.from(out, "base64").toString("utf8");
};
const saved = (data) => path.join(data, "alchemy-path.txt");

// The place given by the user, the usual folders, then a shortcut of the Start menu or the desktop.
export async function findAlchemy(data, env = process.env) {
  let own = "";
  try { own = fs.readFileSync(saved(data), "utf8").replace(/^\uFEFF/, "").trim().replace(/^"|"$/g, ""); } catch (_) {}
  const local = env.LOCALAPPDATA || "";
  const folders = [path.join(local, "Programs", "Alchemy"), path.join(local, "Programs", "alchemy-desktop"), path.join(local, "Alchemy"), path.join(env.ProgramFiles || "C:\\Program Files", "Alchemy")];
  for (const file of [own, ...folders.map((f) => path.join(f, "Alchemy.exe"))]) if (file && isFile(file)) return file;
  const link = await readPath("$s = New-Object -ComObject WScript.Shell; 'Programs', 'CommonPrograms', 'Desktop', 'CommonDesktopDirectory' | ForEach-Object { [Environment]::GetFolderPath($_) } | Where-Object { $_ } | ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter 'Alchemy*.lnk' -Recurse -ErrorAction SilentlyContinue } | ForEach-Object { $s.CreateShortcut($_.FullName).TargetPath } | Where-Object { $_ -like '*\\Alchemy.exe' }");
  return isFile(link) ? link : "";
}

// The user shows Alchemy.exe; remembered for the next times.
export async function chooseAlchemy(data) {
  const file = await readPath("Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.OpenFileDialog; $d.Title = 'Alchemy.exe'; $d.Filter = 'Alchemy.exe|Alchemy.exe'; $o = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }; if ($d.ShowDialog($o) -eq 'OK') { $d.FileName }", { timeout: 600_000 });
  if (!isFile(file)) return "";
  fs.writeFileSync(saved(data), file);
  return file;
}

export const isRunning = async () => /"Alchemy\.exe"/i.test((await windowsTool("tasklist", ["/FI", "IMAGENAME eq Alchemy.exe", "/NH", "/FO", "CSV"])).out);

// Alchemy runs but was not started by a launcher: typically it updated itself and restarted on its own.
export async function runsWithoutApps() {
  if (!(await isRunning())) return false;
  const { out } = await powershell("Get-CimInstance Win32_Process -Filter 'Name=''Alchemy.exe''' | ForEach-Object { [Console]::Out.WriteLine('CMD:' + [string]$_.CommandLine) }");
  return withoutApps(out);
}
// One "CMD:" line per process. Electron's helpers carry --type=.
export const withoutApps = (list) => list.split(/\r?\n/).filter((l) => l.startsWith("CMD:")).map((l) => l.slice(4).trim())
  .some((c) => c && !/\s--type=/.test(c) && !/--remote-debugging-(port=|pipe)/.test(c));

// Asks Alchemy to close, as its window's cross does; never forces it.
export async function quit() {
  await windowsTool("taskkill", ["/IM", "Alchemy.exe"]);
  for (let i = 0; i < 30; i++) { if (!(await isRunning())) return true; await sleep(500); }
  return false;
}

export const start = (exe, port) => new Promise((resolve, reject) => {
  const child = spawn(exe, [`--remote-debugging-port=${port}`], { detached: true, stdio: "ignore", cwd: path.dirname(exe), env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("AL_"))) });
  child.once("error", reject);
  child.once("spawn", () => { child.unref(); resolve(); });
});
