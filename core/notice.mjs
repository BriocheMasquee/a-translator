// The launcher's own small windows, on macOS and Windows. Texts never become part of a command: they are passed as
// arguments (osascript) or in the environment (PowerShell).
import { execFile } from "node:child_process";
import path from "node:path";

export const run = (cmd, args, options = {}) => new Promise((resolve) => {
  execFile(cmd, args, { timeout: 20_000, windowsHide: true, maxBuffer: 8 << 20, ...options }, (error, stdout) => resolve({ code: error ? (typeof error.code === "number" ? error.code : 1) : 0, out: String(stdout || "").trim() }));
});
const system32 = (file) => path.win32.join(process.env.SystemRoot || "C:\\Windows", "System32", file);
// `values` are read in the script as $env:AL_TEXT...
export const powershell = (script, values = {}, options = {}) =>
  run(system32("WindowsPowerShell\\v1.0\\powershell.exe"), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { env: { ...process.env, ...values }, ...options });
export const windowsTool = (name, args) => run(system32(name + ".exe"), args);

const popup = async (text, flags, seconds) =>
  (await powershell("exit (New-Object -ComObject WScript.Shell).Popup($env:AL_TEXT, [int]$env:AL_SECONDS, 'A-Toolbox', [int]$env:AL_FLAGS)",
    { AL_TEXT: text, AL_FLAGS: String(flags + 4096), AL_SECONDS: String(seconds) }, { timeout: (seconds + 30) * 1000 })).code; // 4096: above the other windows

export async function notify(text, platform = process.platform) {
  if (platform === "darwin") await run("osascript", ["-e", 'on run argv\ndisplay notification (item 1 of argv) with title "A-Toolbox"\nend run', text]);
  if (platform === "win32") await powershell("Add-Type -AssemblyName System.Windows.Forms, System.Drawing; $n = New-Object System.Windows.Forms.NotifyIcon; $n.Icon = [System.Drawing.SystemIcons]::Information; $n.Visible = $true; $n.ShowBalloonTip(5000, 'A-Toolbox', $env:AL_TEXT, 'Info'); Start-Sleep -Seconds 6; $n.Dispose()", { AL_TEXT: text });
}

// True only when "yes" was chosen (closing, or 5 minutes without an answer = no). Windows shows its own OK and Cancel buttons.
export async function ask(text, no, yes, { platform = process.platform, seconds = 300 } = {}) {
  if (platform === "darwin") {
    const script = `on run argv\nreturn button returned of (display dialog (item 1 of argv) with title "A-Toolbox" buttons {item 2 of argv, item 3 of argv} default button 2 with icon note giving up after ${seconds})\nend run`;
    return (await run("osascript", ["-e", script, text, no, yes], { timeout: (seconds + 30) * 1000 })).out === yes;
  }
  return platform === "win32" && await popup(text, 1 + 32, seconds) === 1;
}

export async function alert(text, platform = process.platform, seconds = 300) {
  if (platform === "win32") await popup(text, 48, seconds);
}

export const openLink = (url, platform = process.platform) =>
  platform === "darwin" ? run("open", [url]) : run(system32("rundll32.exe"), ["url.dll,FileProtocolHandler", url]);
