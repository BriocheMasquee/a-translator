// Where the launcher keeps its data: downloaded scripts, last known language, personal scripts, options.
import os from "node:os";
import path from "node:path";

export function dataDir(platform = process.platform, env = process.env, home = os.homedir()) {
  if (env.AL_DATA_DIR) return env.AL_DATA_DIR; // tests
  if (platform === "win32") return path.win32.join(env.APPDATA || path.win32.join(home, "AppData", "Roaming"), "A-Toolbox");
  if (platform === "darwin") return path.join(home, "Library", "Application Support", "A-Toolbox");
  return path.join(env.XDG_DATA_HOME || path.join(home, ".local", "share"), "a-toolbox");
}
