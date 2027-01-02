// What is evaluated in Alchemy's pages.
export const OTHER_ORIGIN = "other origin";

// Only when a personal script reads these measures: the browser never names injected scripts in its measures, so each script times its own observers and timers.
const TIMED = `
    const slow = done.slow || (done.slow = []);
    const timed = (what, run) => typeof run !== "function" ? run : function (...args) {
      const start = performance.now();
      try { return run.apply(this, args); } finally {
        const duration = performance.now() - start;
        if (duration >= 5 && slow.push({ name: GM_info.script.name, what, start, duration }) > 1000) slow.shift();
      }
    };
    const MutationObserver = class extends window.MutationObserver { constructor(run) { super(timed("changes", run)); } };
    const setTimeout = (run, ...more) => window.setTimeout(timed("timer", run), ...more);
    const setInterval = (run, ...more) => window.setInterval(timed("timer", run), ...more);
    const requestAnimationFrame = (run) => window.requestAnimationFrame(timed("timer", run));`;

// Wraps a userscript: Alchemy only, never in the stream window, once per document, at document-end, with GM_info.
// The last line names the script in the browser's tools and measures. The menu shows the launcher's version.
export function payload(script, origin, { timed = false, launcher = "" } = {}) {
  const id = JSON.stringify(script.id);
  return `(() => {
  if (location.origin !== ${JSON.stringify(origin)}) return ${JSON.stringify(OTHER_ORIGIN)};
  if (/^\\/game\\/[^/]+\\/stream\\/?$/.test(location.pathname)) return "stream window, skipped";
  const done = window.__A_TOOLBOX__ || (window.__A_TOOLBOX__ = {});
  done.launcher = ${JSON.stringify(launcher)};
  if (done[${id}]) return "already there";
  done[${id}] = true;
  const run = () => {
    const GM_info = { script: { name: ${JSON.stringify(script.name)}, version: ${JSON.stringify(script.version)} } };${timed ? TIMED : ""}
${script.source}
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
  else run();
  return "injected";
})();
//# sourceURL=a-toolbox/${script.id.replace(/^personal:/, "").replace(/(\.user)?\.js$/, "").replace(/[^\w.-]/g, "_")}.js`;
}

// Language of the dictionary active in A-Translator; "en" when there is none or when the translation is off.
export const languageProbe = (origin) => `(() => {
  if (location.origin !== ${JSON.stringify(origin)}) return null;
  const read = (k) => { try { return JSON.parse(localStorage.getItem("__alchemy_translate_" + k + "__")); } catch (_) { return null; } };
  const off = localStorage.getItem("__brioche_apps_off__") || "";
  if (off.includes('"a-translator"') || localStorage.getItem("__alchemy_translate_enabled__") === "0") return "en";
  const packs = read("dict_packs") || {};
  for (const id of read("active_pack_ids") || []) {
    const m = packs[id] && packs[id].meta;
    if (m && m.type === "core" && m.lang) return String(m.lang);
  }
  return "en";
})()`;
