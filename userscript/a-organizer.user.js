// ==UserScript==
// @name         A-Organizer
// @namespace    https://github.com/BriocheMasquee
// @version      2.0.0
// @description  Hide, sort, filter and rearrange your universes, modules, games and characters in Alchemy VTT
// @author       Brioche Masquée
// @match        https://app.alchemyrpg.com/*
// @run-at       document-end
// @inject-into  page
// @grant        none
// @homepageURL  https://github.com/BriocheMasquee/a-toolbox
// @supportURL   https://github.com/BriocheMasquee/a-toolbox/issues
// @downloadURL  https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-organizer.user.js
// @updateURL    https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-organizer.user.js
// @license      MIT
// ==/UserScript==

// Unofficial, fan-made script, not affiliated with Arboreal, LLC.
// It only changes what is displayed: nothing is modified in the Alchemy account, and no server other than Alchemy's is contacted.
// The description of a module is read from Alchemy, once per module, when its information is opened or when the mouse rests on the "i" button.
// On the home page, the list of your games and universes is read from Alchemy, to leave out of "Jump Back In" those you have deleted.
// The images of the information sheet come from Alchemy's image servers. The account id, already present in the page, is only used to tell
// what is yours (the games you run, the universes you own) from the rest: it is neither stored nor sent.
// Settings are kept in the local storage of the browser (or of the desktop app).

(() => {
  "use strict";
  if (window.__ALCHEMY_MASQUAGE__) return; // already loaded, by another userscript manager or by a launcher
  window.__ALCHEMY_MASQUAGE__ = true;

  // ===== "A-Toolbox" menu 4 — shared block, identical in every Brioche Masquée app. Edit it in a-toolbox, never here. =====
  // Adds an "A-Toolbox" line to Alchemy's logo menu. Each app works alone: the first one loaded draws the line, the
  // others join its list. If two apps carry different versions of this block, the newest one draws.
  // myApps.start({ id, name, version, icon (inner SVG, 24x24), color, note }) lists the app and returns false when the user
  // switched it off: the script must then stop there. myApps.update(id, { open, badge }) completes it once it runs:
  // open() shows the app's own window, badge() returns true when the app has an update (red dot beside its name).
  // The note is one short line (about 32 letters): a longer one is cut. Pinned, the apps with a window also get a small
  // floating bar of icons, which can be moved and stays from one page to the next.
  const myApps = (() => {
    const VERSION = 4;
    const old = window.__BRIOCHE_APPS__;
    if (old && old.version >= VERSION) return old;
    const apps = old ? old.apps : new Map();
    if (old) old.stop();

    const MENU = '[data-id="context-menu"]', ITEM = '[data-id="menu-item"]', LABEL = '[data-id="menu-item-label"]';
    const LOGO = 'button[aria-haspopup="menu"]:has(svg[viewBox="0 0 54 32"])';
    const GRID = "<circle cx='5' cy='5' r='2.5'/><circle cx='12' cy='5' r='2.5'/><circle cx='19' cy='5' r='2.5'/><circle cx='5' cy='12' r='2.5'/><circle cx='12' cy='12' r='2.5'/><circle cx='19' cy='12' r='2.5'/><circle cx='5' cy='19' r='2.5'/><circle cx='12' cy='19' r='2.5'/><circle cx='19' cy='19' r='2.5'/>";
    const OFF_KEY = "__brioche_apps_off__"; // ids of the apps switched off, read when the page loads
    const PIN_KEY = "__brioche_apps_pin__"; // floating bar: { on, x, y }
    const PIN = "<path d='M9 3h6l-1 6 4 4H6l4-4zM12 13v8'/>", HOME = "https://github.com/BriocheMasquee/a-toolbox";
    const readOff = () => { try { const v = JSON.parse(localStorage.getItem(OFF_KEY)); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const isOff = (id) => readOff().includes(id);
    const setOff = (id, off) => { try { localStorage.setItem(OFF_KEY, JSON.stringify([...readOff().filter((x) => x !== id), ...(off ? [id] : [])])); } catch (_) {} };
    const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
    const readPin = () => { try { const v = JSON.parse(localStorage.getItem(PIN_KEY)); return v && typeof v === "object" ? v : {}; } catch (_) { return {}; } };
    const savePin = (more) => { try { localStorage.setItem(PIN_KEY, JSON.stringify({ ...readPin(), ...more })); } catch (_) {} };
    const svg = (paths, size) => `<svg width='${size}' height='${size}' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>${paths}</svg>`;
    const sorted = () => [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
    const hasNews = (app) => { try { return !!(app.badge && app.badge()); } catch (_) { return false; } };
    const fiberOf = (n) => { const k = Object.keys(n).find((x) => x.startsWith("__reactFiber$")); return k ? n[k] : null; };

    const style = el("style", { textContent: `
      .bm-line{cursor:pointer;position:relative}
      .bm-reload[hidden]{display:none!important}
      .bm-line .bm-more{margin-left:auto;padding-left:14px;color:rgba(255,255,255,.5);font-size:15px;line-height:1}
      .bm-line:hover,.bm-line:focus-visible,.bm-line[aria-expanded="true"]{background:rgba(255,255,255,.1)!important;outline:none}
      .bm-line:is(:hover,:focus-visible,[aria-expanded="true"]) ${LABEL}{color:#fff!important}
      .bm-dot{flex:none;width:8px;height:8px;margin-left:8px;border-radius:99px;background:#df343d;box-shadow:0 0 4px #df343d}
      #bm-apps{position:fixed;z-index:2147483000;box-sizing:border-box;width:320px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;padding:6px;border:1px solid rgba(255,255,255,.14);border-radius:14px;
        background:linear-gradient(160deg,#24262e,#2e2833);box-shadow:0 2px 12px rgba(0,0,0,.5);color:#fff;font-size:12px;line-height:1.35}
      :is(#bm-apps,#bm-bar) *{box-sizing:border-box}
      .bm-head{display:flex;flex-direction:row;align-items:center;justify-content:space-between;height:34px;margin:0 2px 4px;padding:0 4px 4px 6px;border-bottom:1px solid rgba(255,255,255,.1);font-size:13px}
      .bm-head b{font-weight:600}
      .bm-head i{margin-left:6px;font-weight:300;font-size:11px;color:rgba(255,255,255,.5)}
      .bm-pin{flex:none;display:flex;align-items:center;justify-content:center;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:8px;background:none;color:rgba(255,255,255,.6);cursor:pointer}
      .bm-pin[aria-pressed="true"]{color:#e6c88f}
      .bm-pin:is(:hover,:focus-visible){background:rgba(255,255,255,.1);outline:none}
      #bm-bar{position:fixed;z-index:2147481000;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:8px;max-height:calc(100vh - 16px);padding:6px;border:1px solid rgba(255,255,255,.1);border-radius:14px;
        background:linear-gradient(160deg,#24262e,#2e2833);box-shadow:0 2px 12px rgba(0,0,0,.5);color:#fff}
      .bm-grip{flex:none;display:flex;align-items:center;justify-content:center;width:30px;height:18px;margin:0;padding:0;border:0;border-radius:6px;background:none;color:rgba(255,255,255,.4);cursor:grab;touch-action:none}
      .bm-grip:is(:hover,:focus-visible){color:#fff;outline:none}
      .bm-grip:active{cursor:grabbing}
      .bm-go{position:relative;margin:0;padding:0;border:0;color:#fff;cursor:pointer;transition:filter .15s}
      .bm-go:is(:hover,:focus-visible){filter:brightness(1.25);outline:none}
      .bm-go .bm-dot{position:absolute;right:-3px;top:-3px;margin:0}
      #bm-tip{position:fixed;z-index:2147483001;box-sizing:border-box;padding:7px 14px;border:1px solid rgba(255,255,255,.1);border-radius:99px;background:#1b1b1f;box-shadow:0 2px 12px rgba(0,0,0,.5);color:#fff;
        font:700 10px/1.3 NomineeExtended,Nominee,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;pointer-events:none}
      .bm-app{display:flex;flex-direction:row;align-items:center;gap:8px}
      .bm-main{flex:1;min-width:0;display:flex;flex-direction:row;align-items:center;gap:10px;margin:0;padding:8px;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left}
      button.bm-main{cursor:pointer}
      button.bm-main:is(:hover,:focus-visible){background:rgba(255,255,255,.08);outline:none}
      .bm-icon{flex:none;display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px}
      .bm-app[data-off] :is(.bm-icon,.bm-text){opacity:.5}
      .bm-text{flex:1;min-width:0;display:flex;flex-direction:column}
      .bm-name{display:flex;flex-direction:row;align-items:center}
      .bm-name b{font-weight:600}
      .bm-name i{margin-left:6px;font-style:normal;font-size:10px;color:rgba(255,255,255,.45)}
      .bm-text small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:rgba(255,255,255,.6)}
      .bm-more{color:rgba(255,255,255,.5);font-size:15px}
      button.bm-main .bm-more{color:#e6c88f}
      .bm-switch{flex:none;position:relative;width:36px;height:20px;margin:0 8px 0 0;padding:0;border:0;border-radius:99px;background:rgba(255,255,255,.2);cursor:pointer;transition:background .15s}
      .bm-switch::before{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:99px;background:#fff;transition:transform .15s}
      .bm-switch[aria-checked="true"]{background:#8a6c3c}
      .bm-switch[aria-checked="true"]::before{transform:translateX(16px)}
      .bm-switch:focus-visible,.bm-reload:focus-visible{outline:2px solid #fff;outline-offset:2px}
      .bm-foot{display:flex;flex-direction:column;gap:8px;margin:6px 8px 4px;padding-top:8px;border-top:1px solid rgba(255,255,255,.1);font-size:11px;color:rgba(255,255,255,.5)}
      .bm-credit,.bm-credit div{display:block}
      .bm-credit{font-size:10px;line-height:1.5;letter-spacing:normal;text-align:center;white-space:nowrap}
      .bm-credit div:first-child{font-size:11px;color:rgba(255,255,255,.7)}
      .bm-credit a{color:#e6c88f;text-decoration:none}
      .bm-credit a:is(:hover,:focus-visible){text-decoration:underline;outline:none}
      .bm-reload{height:30px;margin:0;border:0;border-radius:99px;background:#fff;color:#6f5120;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
    ` });

    // The logo menu is recognized through React (it belongs to the logo button), otherwise by its place under the button.
    function isLogoMenu(list, logo) {
      let f = fiberOf(list);
      if (f) {
        for (let n = 0; f && n < 200; f = f.return, n++) {
          const node = f.stateNode;
          if (!(node instanceof HTMLElement) || node === list) continue;
          if (node.matches(MENU)) return false; // submenu
          if (!node.contains(logo)) continue;
          // Closest shared parent: the bar that holds the logo. For any other menu, it is the whole page.
          const h = node.getBoundingClientRect().height;
          return h > 0 && h < 80 && Math.abs(logo.getBoundingClientRect().left - list.getBoundingClientRect().left) < 60;
        }
        return false;
      }
      const a = logo.getBoundingClientRect(), b = list.getBoundingClientRect();
      return Math.abs(a.left - b.left) < 40 && b.top >= a.top && b.top - a.bottom < 40;
    }

    const press = (run) => (e) => { e.preventDefault(); e.stopPropagation(); run(e); };
    const closeMenu = () => { for (const type of ["mousedown", "mouseup"]) document.body.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true })); };
    let panel = null, line = null, byHover = false, leaving = 0;
    // With a mouse, the list opens when the pointer reaches the line and closes shortly after it left both of them
    const stay = () => clearTimeout(leaving);
    const leave = (e) => { if (e.pointerType !== "mouse") return; stay(); leaving = setTimeout(() => closePanel(), 350); };
    // Tooltip in Alchemy's style, beside the element: text() is read each time, a switch changes its own
    let tip = null, tipOf = null;
    function hideTip(from) { if (from && from !== tipOf) return; if (tip) tip.remove(); tip = tipOf = null; }
    function withTip(node, text) {
      const show = () => {
        hideTip();
        tip = el("div", { id: "bm-tip", textContent: text() });
        tip.setAttribute("role", "tooltip");
        tipOf = node;
        document.body.append(tip);
        placeTip();
        // A-Translator may put a longer text in it
        const shown = tip;
        requestAnimationFrame(() => { if (tip === shown) placeTip(); });
      };
      node.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
      node.addEventListener("pointerleave", () => hideTip(node));
      node.addEventListener("focus", () => { if (node.matches(":focus-visible")) show(); });
      node.addEventListener("blur", () => hideTip(node));
      node.addEventListener("click", () => { if (tipOf === node) { if (node.isConnected) show(); else hideTip(); } });
      return node;
    }
    function placeTip() {
      const a = tipOf.getBoundingClientRect(), box = (tipOf.closest("#bm-apps,#bm-bar") || tipOf).getBoundingClientRect(), t = tip.getBoundingClientRect();
      const right = box.right + 8, fits = right + t.width <= innerWidth - 8;
      tip.style.left = Math.max(8, fits ? right : box.left - 8 - t.width) + "px";
      tip.style.top = Math.max(8, Math.min(a.top + (a.height - t.height) / 2, innerHeight - t.height - 8)) + "px";
    }

    // Floating bar: one icon for each app that has a window
    let bar = null;
    const canPin = () => [...apps.values()].some((app) => app.open);
    function closeBar() { if (!bar) return; if (tipOf && bar.contains(tipOf)) hideTip(); bar.remove(); bar = null; }
    function moveBar(x, y) {
      const r = bar.getBoundingClientRect();
      const at = { x: Math.round(Math.max(8, Math.min(x, innerWidth - r.width - 8))), y: Math.round(Math.max(8, Math.min(y, innerHeight - r.height - 8))) };
      bar.style.left = at.x + "px";
      bar.style.top = at.y + "px";
      return at;
    }
    function placeBar() { const { x, y } = readPin(); if (bar) moveBar(Number.isFinite(x) ? x : 16, Number.isFinite(y) ? y : 120); }
    function drawBar() {
      const had = bar && bar.contains(document.activeElement) ? document.activeElement.dataset.key : "";
      closeBar();
      if (!readPin().on || !canPin() || !document.body) return;
      const grip = el("button", { type: "button", className: "bm-grip", innerHTML: "<svg width='16' height='8' viewBox='0 0 16 8' fill='currentColor' aria-hidden='true'><circle cx='2' cy='2' r='1.4'/><circle cx='8' cy='2' r='1.4'/><circle cx='14' cy='2' r='1.4'/><circle cx='2' cy='6' r='1.4'/><circle cx='8' cy='6' r='1.4'/><circle cx='14' cy='6' r='1.4'/></svg>" });
      grip.setAttribute("aria-label", "Move");
      grip.dataset.key = "grip";
      grip.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        hideTip();
        const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        const move = (m) => { if (bar) savePin(moveBar(m.clientX - dx, m.clientY - dy)); };
        const end = () => { grip.removeEventListener("pointermove", move); grip.removeEventListener("pointerup", end); grip.removeEventListener("pointercancel", end); };
        grip.setPointerCapture(e.pointerId);
        grip.addEventListener("pointermove", move);
        grip.addEventListener("pointerup", end);
        grip.addEventListener("pointercancel", end);
      });
      grip.addEventListener("keydown", (e) => {
        const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
        if (!step) return;
        const r = bar.getBoundingClientRect();
        press(() => savePin(moveBar(r.left + step[0], r.top + step[1])))(e);
      });
      const icons = sorted().filter((app) => app.open).map((app) => {
        const go = el("button", { type: "button", className: "bm-icon bm-go", innerHTML: svg(app.icon, 17) });
        go.style.background = app.color;
        go.dataset.key = app.id;
        go.setAttribute("aria-label", app.name);
        if (hasNews(app)) go.append(el("span", { className: "bm-dot" }));
        go.addEventListener("click", press(() => { hideTip(); app.open(); }));
        return withTip(go, () => app.name);
      });
      bar = el("div", { id: "bm-bar" }, grip, ...icons, pinButton());
      bar.setAttribute("role", "toolbar");
      bar.setAttribute("aria-label", "A-Toolbox");
      document.body.append(bar);
      placeBar();
      if (had) bar.querySelector(`[data-key="${had}"]`)?.focus();
    }
    // The same pin in the list and in the bar
    function pinButton() {
      const on = !!readPin().on, name = on ? "Unpin" : "Pin";
      const pin = el("button", { type: "button", className: "bm-pin", innerHTML: svg(PIN, 15) });
      pin.dataset.key = "pin";
      pin.setAttribute("aria-label", name);
      pin.setAttribute("aria-pressed", String(on));
      pin.addEventListener("click", press(() => {
        hideTip();
        // The first time, the bar takes the place of the list
        const at = panel && !Number.isFinite(readPin().x) ? panel.getBoundingClientRect() : null;
        savePin({ on: !on, ...(at ? { x: Math.round(at.left), y: Math.round(at.top) } : {}) });
        if (panel) { closePanel(); closeMenu(); }
        drawBar();
      }));
      return withTip(pin, () => name);
    }

    function closePanel(focusLine) {
      stay();
      if (panel && tipOf && panel.contains(tipOf)) hideTip();
      if (!panel) return;
      panel.remove();
      panel = null;
      if (line) { line.setAttribute("aria-expanded", "false"); if (focusLine) line.focus(); }
    }

    function openPanel(byKeyboard) {
      closePanel();
      byHover = false;
      const rows = sorted().map((app) => {
        const title = el("span", { className: "bm-name" }, el("b", { textContent: app.name }), el("i", { textContent: app.version }));
        if (hasNews(app)) title.append(el("span", { className: "bm-dot" }));
        const text = el("span", { className: "bm-text" }, title, el("small", { textContent: app.note }));
        const icon = el("span", { className: "bm-icon", innerHTML: svg(app.icon, 17) });
        icon.style.background = app.color;
        const main = el(app.open ? "button" : "div", { className: "bm-main" }, icon, text);
        if (app.open) {
          main.type = "button";
          main.append(el("span", { className: "bm-more", textContent: "›", ariaHidden: "true" }));
          main.addEventListener("click", press(() => { closePanel(); closeMenu(); app.open(); }));
        }
        const onOff = el("button", { type: "button", className: "bm-switch" });
        onOff.setAttribute("role", "switch");
        onOff.setAttribute("aria-label", app.name);
        const row = el("div", { className: "bm-app" }, main, onOff);
        row.dataset.app = app.id;
        const show = () => { const off = isOff(app.id); onOff.setAttribute("aria-checked", String(!off)); row.toggleAttribute("data-off", off); };
        onOff.addEventListener("click", press(() => { setOff(app.id, !isOff(app.id)); show(); showReload(); }));
        show();
        withTip(onOff, () => (isOff(app.id) ? "Enable" : "Disable"));
        return row;
      });
      // Switching an app on or off takes effect when the page loads again
      const reload = el("button", { type: "button", className: "bm-reload", textContent: "Reload to apply" });
      reload.addEventListener("click", press(() => location.reload()));
      const showReload = () => { reload.hidden = sorted().every((app) => isOff(app.id) === app.startedOff); placePanel(); };
      const site = el("a", { href: HOME, target: "_blank", rel: "noopener noreferrer", textContent: "Brioche Masquée" });
      const credit = el("div", { className: "bm-credit" }, el("div", {}, el("span", { textContent: "Unofficial scripts by" }), " ", site),
        el("div", { textContent: "Alchemy is © Arboreal, LLC. All rights reserved" }));
      // Version of the launcher; nothing when the scripts run without it
      const title = el("span", {}, el("b", { textContent: "A-Toolbox" })), launcher = window.__A_TOOLBOX__?.launcher;
      if (launcher) title.append(el("i", { textContent: `(${launcher})` }));
      const head = el("div", { className: "bm-head" }, title);
      if (canPin()) head.append(pinButton());
      rows.unshift(head);
      rows.push(el("div", { className: "bm-foot" }, reload, credit));
      panel = el("div", { id: "bm-apps" }, ...rows);
      panel.setAttribute("role", "group");
      panel.addEventListener("pointerenter", stay);
      panel.addEventListener("pointerleave", leave);
      const label = line.querySelector(LABEL);
      panel.style.fontFamily = getComputedStyle(label || line).fontFamily;
      document.body.append(panel);
      line.setAttribute("aria-expanded", "true");
      showReload();
      if (byKeyboard) panel.querySelector(".bm-app button")?.focus();
    }
    // Beside the menu; under the line when there is no room beside
    function placePanel() {
      if (!panel || !line) return;
      const l = line.getBoundingClientRect(), m = (line.closest(MENU) || line).getBoundingClientRect(), p = panel.getBoundingClientRect();
      const beside = m.right + 8 + p.width <= innerWidth - 8;
      const top = beside ? l.top - 6 : l.bottom + 4;
      panel.style.left = Math.max(8, beside ? m.right + 8 : Math.min(m.left, innerWidth - p.width - 8)) + "px";
      panel.style.top = Math.max(8, Math.min(top, innerHeight - p.height - 8)) + "px";
    }

    // A line built like Alchemy's own lines: same classes, same colors, same alignment
    function makeLine(model) {
      const icon = model.firstElementChild, label = model.querySelector(LABEL), size = parseFloat(getComputedStyle(icon).width) || 14;
      const copy = (from, node) => { node.className = from.className; node.style.cssText = from.style.cssText; return node; };
      const text = copy(label, el("div", { textContent: "A-Toolbox" }));
      text.dataset.id = "menu-item-label";
      text.style.width = "auto";
      const row = copy(model, el("div", { tabIndex: 0 },
        copy(icon, el("div", { innerHTML: `<svg width='${size}' height='${size}' viewBox='0 0 24 24' fill='#FFF' aria-hidden='true'>${GRID}</svg>` })), text));
      row.append(el("span", { className: "bm-more", textContent: "›", ariaHidden: "true" }));
      row.classList.add("bm-line");
      row.setAttribute("role", "button");
      row.setAttribute("aria-expanded", "false");
      row.addEventListener("click", press(() => { if (!panel) openPanel(false); else if (!byHover) closePanel(); }));
      row.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; stay(); if (!panel) { openPanel(false); byHover = true; } });
      row.addEventListener("pointerleave", leave);
      row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") press(() => openPanel(true))(e); });
      return row;
    }

    function dress() {
      if (line && !line.isConnected) { closePanel(); line = null; }
      if (line || !apps.size || !document.querySelector(MENU)) return;
      const logo = document.querySelector(LOGO);
      if (!logo) return;
      for (const list of document.querySelectorAll(MENU)) {
        if (!isLogoMenu(list, logo)) continue;
        const kids = [...list.children].filter((n) => !n.matches(".bm-line")), rows = kids.filter((n) => n.matches(ITEM) && n.querySelector("svg") && n.querySelector(LABEL));
        if (!rows.length) return;
        // End of the last group before "Sign Out" / "Quit Game": right before the last separator, whatever the language
        const last = kids.map((n) => !n.matches(ITEM) && !n.textContent).lastIndexOf(true);
        const model = rows.find((n) => getComputedStyle(n).cursor !== "not-allowed") || rows[0];
        // Alchemy keeps its closed menu and shows the same one again: our earlier line is still in it
        for (const old of list.querySelectorAll(":scope > .bm-line")) old.remove();
        line = makeLine(model);
        list.insertBefore(line, last > 0 ? kids[last] : null);
        return;
      }
    }

    // Alchemy closes its menu on any press outside: a press in our panel must not count as one
    const PRESS = ["pointerdown", "mousedown", "touchstart", "pointerup", "mouseup", "touchend"];
    const onPress = (e) => {
      if (!panel) return;
      if (panel.contains(e.target)) e.stopImmediatePropagation();
      else if (e.type === "pointerdown" && !(line && line.contains(e.target))) closePanel();
    };
    const onKey = (e) => {
      if (!panel) return;
      if (e.key === "Escape" || (e.key === "ArrowLeft" && panel.contains(document.activeElement))) { e.preventDefault(); e.stopImmediatePropagation(); closePanel(true); return; }
      const all = [...panel.querySelectorAll("button:not([hidden]),a")], at = all.indexOf(document.activeElement);
      if (at >= 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); e.stopImmediatePropagation(); all[(at + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length].focus(); }
    };
    const watcher = new MutationObserver(() => { dress(); if (tip && !tipOf.isConnected) hideTip(); if (bar ? !bar.isConnected : document.body && readPin().on && canPin()) drawBar(); });
    const onResize = () => { hideTip(); placePanel(); placeBar(); };

    const refresh = () => { if (panel) openPanel(false); else dress(); drawBar(); };
    const api = {
      version: VERSION, apps,
      start(app) { const off = isOff(app.id); apps.set(app.id, { ...app, startedOff: off }); refresh(); return !off; },
      update(id, more) { Object.assign(apps.get(id), more); refresh(); },
      stop() {
        watcher.disconnect();
        for (const type of PRESS) window.removeEventListener(type, onPress, true);
        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("resize", onResize);
        closePanel();
        closeBar();
        hideTip();
        if (line) line.remove();
        style.remove();
      }
    };
    document.documentElement.append(style);
    for (const type of PRESS) window.addEventListener(type, onPress, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    watcher.observe(document.documentElement, { childList: true, subtree: true });
    window.__BRIOCHE_APPS__ = api;
    if (old) Object.assign(old, { start: api.start, update: api.update }); // apps that joined the former block now talk to this one
    dress();
    drawBar();
    return api;
  })();
  // ===== end of "A-Toolbox" menu =====
  if (!myApps.start({
    id: "a-organizer", name: "A-Organizer", color: "#6a4bb0", note: "Library organization",
    version: (typeof GM_info !== "undefined" && GM_info?.script?.version) || "2.0.0",
    icon: "<rect x='3' y='4' width='7' height='7' rx='1.5'/><rect x='14' y='4' width='7' height='7' rx='1.5'/><rect x='3' y='15' width='7' height='5' rx='1.5'/><path d='M14 17.5h7'/>"
  })) return; // switched off by the user

  const STORE_KEY = "__alchemy_masquage__";
  // ---------- Displayed texts ----------
  // Single table. [singular, plural] is picked from {n}; {name} is replaced by its value. No logic ever reads a displayed text.
  const TEXTS = {
    "kind.universe": "Universes", "kind.module": "Modules", "kind.game": "Games", "kind.character": "Characters",
    "unnamed": "Untitled",
    "sort.alchemy": "Original order", "sort.mine": "Custom order", "sort.az": "Alpha (A-Z)", "sort.za": "Alpha (Z-A)", "sort.newest": "Release Date (Newest)", "sort.oldest": "Release Date (Oldest)", "sort.recent": "Newest first", "sort.system": "By system",
    "cat.all": "All", "cat.game": "Games", "cat.media": "Resources", "cat.supp": "5E supplements",
    "game.all": "All", "game.gm": "GM", "game.player": "Player",
    "character.all": "All", "character.in": "In a game", "character.out": "Not in a game",
    "count.universe": ["{n} universe", "{n} universes"], "count.game": ["{n} game", "{n} games"], "count.character": ["{n} character", "{n} characters"],
    "pill.title": "{label}: {count}", "cat.allTypes": "All types",
    "system.none": "No system", "system.custom": "Custom system",
    "empty.universe": "No universes in this section match the filter.", "empty.item": "Nothing in this section matches the filter.",
    "type.title": "Universe type, used by the filter", "type.auto": "Auto: {type}", "type.of": "Type of {name}",
    "line.name": "Sort, filter and hidden items", "line.organize": "Organize", "line.open": "Show tools: {state}", "line.close": "Collapse", "line.closeName": "Hide tools",
    "line.sortUniverses": "Sort universes", "line.sortGames": "Sort games", "line.sortCharacters": "Sort characters", "line.sort": "Sort", "line.moduleOrder": "Module order",
    "line.failed": "Not saved", "line.failedWhy": "Alchemy is blocking storage: these settings will be lost when the page reloads",
    "arrange": "Rearrange", "arrange.library": "Set your own order and correct universe types", "arrange.modules": "Set your own module order", "arrange.game": "Set your own game order", "arrange.character": "Set your own character order",
    "arrange.on": "Rearranging", "arrange.how": "Drag the cards or use the arrows", "arrange.undo": "Undo", "arrange.undoWhy": "Undo the last change", "arrange.resetWhy": "Clear the custom order", "arrange.done": "Done", "arrange.doneWhy": "Done (Esc)",
    "arrange.first": "Move to start", "arrange.last": "Move to end", "arrange.firstOf": "Move {name} to start", "arrange.lastOf": "Move {name} to end", "arrange.prev": "Move {name} back", "arrange.next": "Move {name} forward",
    "say.position": "{name}: position {at} of {total}", "say.undone": "Change undone", "say.reset": "Original order restored", "say.shown": "{name} is visible again", "say.hidden": "{name} is hidden",
    "hidden.title": "Hidden items", "hidden.count": ["{n} hidden item", "{n} hidden items"], "hidden.here": ["{n} hidden item on this page", "{n} hidden items on this page"], "hidden.zero": "no hidden items", "hidden.none": "Nothing is hidden on this page.",
    "hidden.short": ["{n} hidden", "{n} hidden"], "hidden.show": ["{n} hidden · Show", "{n} hidden · Show"], "hidden.shown": ["{n} hidden item shown", "{n} hidden items shown"], "hidden.shownHide": ["{n} hidden item shown · Hide", "{n} hidden items shown · Hide"],
    "hidden.unhide": "Unhide", "hidden.unhideOf": "Unhide {name}", "hidden.all": "Unhide all", "hidden.undo": "Undo", "hidden.dim": "Show hidden items greyed out",
    "forms.label": "Also hide in game forms", "forms.why": "New Game and Edit Game no longer offer hidden modules and universes",
    "file.export": "Export", "file.exportWhy": "Save hidden items, custom orders and corrected types from every page", "file.exported": "File exported: {file}",
    "file.import": "Import", "file.importWhy": "Add the contents of an exported file", "file.bad": "This file is not a list of hidden items.",
    "file.gotItems": ["{n} item imported", "{n} items imported"], "file.gotModules": ["module order imported for {n} universe", "module order imported for {n} universes"], "file.gotUniverses": "universe order imported", "file.gotTypes": ["{n} corrected type imported", "{n} corrected types imported"], "file.gotRest": "settings imported",
    "tile.actions": "Actions for {name}", "tile.of": "{action}: {name}", "tile.info": "Show information",
    "hide.universe": "Hide this universe", "hide.module": "Hide this module", "hide.game": "Hide this game", "hide.character": "Hide this character",
    "unhide.universe": "Unhide this universe", "unhide.module": "Unhide this module", "unhide.game": "Unhide this game", "unhide.character": "Unhide this character",
    "home.all": "All", "home.hide": "Hide from Jump Back In", "home.unhide": "Show in Jump Back In again", "home.library": "Hidden in your library",
    "home.pin": "Keep at the start", "home.unpin": "Stop keeping at the start", "say.pinned": "{name} is kept at the start", "say.unpinned": "{name} is no longer kept at the start",
    "sheet.loading": "Loading…", "sheet.empty": "No description.", "sheet.failed": "Description unavailable.", "sheet.close": "Close", "sheet.content": "Contents", "sheet.care": "Sensitive themes",
    "sheet.released": "Released {date}", "sheet.obtained": "Obtained {date}", "sheet.enlarge": "Enlarge", "sheet.enlargeN": "Enlarge screenshot {n}", "sheet.enlargeText": "Enlarge screenshot {n}: {text}", "sheet.reduce": "Shrink", "sheet.reduceName": "Shrink screenshot",
    "module.core-rules": "Core rules", "module.quickstart": "Quickstart", "module.supplement": "Supplement", "module.adventure": "Adventure", "module.setting": "Setting",
    "module.map": "Map", "module.scene": "Scene", "module.music": "Music", "module.ambience": "Ambience", "module.motion": "Motion", "module.token": "Token",
    "res.article": ["Article", "Articles"], "res.character": ["NPC", "NPCs"], "res.premade": ["Premade", "Premades"], "res.handout": ["Handout", "Handouts"], "res.item": ["Item", "Items"], "res.feature": ["Feature", "Features"],
    "res.action": ["Action", "Actions"], "res.spell": ["Spell", "Spells"], "res.card": ["Card", "Cards"], "res.scene": ["Scene", "Scenes"], "res.asset": ["Asset", "Assets"]
  };
  // Translations come from A-Translator, when it is active: its dictionary may hold "a-organizer: <english text>" entries, with "|one", "|few"...
  // variants for plurals. Without them, the text stays in English (and A-Translator still translates the words it knows).
  // The same English text can need two translations: the context is then part of the key.
  const CONTEXT = { "cat.all": "universes", "cat.game": "universes", "game.all": "games", "character.all": "characters", "sheet.content": "module", "home.all": "home" };
  function translator() {
    const c = window.__AlchemyTranslateCore__;
    return c && c.enabled && c.dict instanceof Map && c.dict.size ? c : null;
  }
  const entryKey = (key, text) => ("a-organizer" + (Object.hasOwn(CONTEXT, key) ? " (" + CONTEXT[key] + ")" : "") + ": " + text).toLowerCase();
  // Names taken from Alchemy's own "Sort Order" setting: its own translation is used, so that both always read the same
  const ALCHEMY_TEXT = new Set(["sort.az", "sort.za", "sort.newest", "sort.oldest"]);
  // Dates and numbers follow the language of our texts
  function locale() {
    const c = translator();
    if (!c || !c.dict.has(entryKey("sheet.released", TEXTS["sheet.released"]))) return "en-US";
    try { return Intl.getCanonicalLocales(String(c.pluralLang || "en").replace(/_/g, "-"))[0]; } catch (_) { return "en-US"; }
  }
  const number = (n) => n.toLocaleString(locale());
  const category = (lang, n) => new Intl.PluralRules(lang).select(n);
  function tx(key, vars = {}) {
    const text = TEXTS[key], c = translator();
    if (text === undefined) return key;
    let s = Array.isArray(text) ? text[category("en-US", vars.n) === "one" ? 0 : 1] : text;
    if (c) {
      const base = ALCHEMY_TEXT.has(key) ? text.toLowerCase() : entryKey(key, Array.isArray(text) ? text[1] : text);
      s = (Array.isArray(text) && c.dict.get(base + "|" + category(locale(), vars.n))) || c.dict.get(base) || s;
    }
    return s.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(vars, k) ? (typeof vars[k] === "number" ? number(vars[k]) : String(vars[k])) : m));
  }
  // { key: text }, read from the table on each access
  const labels = (keys) => Object.defineProperties({}, Object.fromEntries(Object.entries(keys).map(([k, key]) => [k, { enumerable: true, get: () => tx(key) }])));
  // Tooltip or aria-label: only rewritten when our own text changes, so that a translation made by A-Translator is kept
  const said = new WeakMap();
  const TIP = "data-amasq-tip"; // text of our tooltips
  function setSaid(node, name, value) {
    const mine = said.get(node) || {};
    if (mine[name] === value && node.hasAttribute(name)) return;
    mine[name] = value;
    said.set(node, mine);
    node.setAttribute(name, value);
  }

  const KINDS = labels({ universe: "kind.universe", module: "kind.module", game: "kind.game", character: "kind.character" });
  const COLUMN = '[data-id="column"],[data-id="paged-grid-column"]';
  const CARD = '[data-id="card-popover-container"]';
  const DOTS = CARD + ',[data-id="card-hover-menu"]'; // the two containers Alchemy uses for the "•••" button

  const EYE = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/></svg>";
  const EYE_OFF = EYE.replace("</svg>", "<path d='M4 3l16 18'/></svg>");

  const PIN = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M9 3h6l-1 7 4 4H6l4-4z'/><path d='M12 14v7'/></svg>";
  const PIN_OFF = PIN.replace("fill='none'", "fill='currentColor'");

  // ---------- Hidden items: { "universe:ID": { name, parent, parentId } } ----------
  const isId = (v) => typeof v === "string" && /^[\w-]{1,64}$/.test(v);
  const cleanName = (v) => { const s = String(v || "").slice(0, 200); return s === "Sans nom" ? "" : s; }; // placeholder stored as a name by early versions
  function cleanItems(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [key, v] of Object.entries(raw)) {
      const m = /^(\w+):([\w-]+)$/.exec(key);
      if (!m || !Object.hasOwn(KINDS, m[1])) continue;
      out[key] = { name: cleanName(v && v.name), parent: String((v && v.parent) || "").slice(0, 200) };
      if (m[1] !== "universe" && isId(v && v.parentId)) out[key].parentId = v.parentId;
    }
    return out;
  }
  // Custom module order: { universeId: [moduleId, ...] }
  function cleanOrders(raw) {
    const out = Object.create(null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [uid, list] of Object.entries(raw)) {
      if (!isId(uid) || !Array.isArray(list)) continue;
      const ids = [...new Set(list.filter(isId))].slice(0, 5000);
      if (ids.length) out[uid] = ids;
    }
    return out;
  }
  // Library: sort, filter, custom universe order and manually corrected types
  const SORTS = labels({ alchemy: "sort.alchemy", mine: "sort.mine", az: "sort.az", za: "sort.za", recent: "sort.recent", system: "sort.system" });
  const MODULE_SORTS = labels({ alchemy: "sort.alchemy", mine: "sort.mine", newest: "sort.newest", oldest: "sort.oldest", az: "sort.az", za: "sort.za" });
  const MODS = ["newest", "oldest", "az", "za"]; // sorts of the modules, in the order of Alchemy's own list
  const CATS = labels({ game: "cat.game", media: "cat.media", supp: "cat.supp" });
  // Pills of the Games and Characters pages
  const GROUPS = { game: labels({ "": "game.all", gm: "game.gm", player: "game.player" }), character: labels({ "": "character.all", in: "character.in", out: "character.out" }) };
  // { "games", "characters", universeId + "_games"...: { sort, cat: selected pill } }
  function cleanViews(raw) {
    const out = Object.create(null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw).slice(0, 5000)) {
      if (!isId(k) || !v || typeof v !== "object") continue;
      const sort = typeof v.sort === "string" && Object.hasOwn(SORTS, v.sort) ? v.sort : "alchemy";
      const cat = typeof v.cat === "string" && Object.hasOwn(GROUPS[/characters$/.test(k) ? "character" : "game"], v.cat) ? v.cat : "";
      if (sort !== "alchemy" || cat) out[k] = { sort, cat };
    }
    return out;
  }
  // "Jump Back In" section of the home page: { cat: selected pill, hide: { key: { name } }, pins: [key] }
  const HOME_CATS = labels({ "": "home.all", game: "kind.game", universe: "kind.universe" });
  const isHomeKey = (k) => typeof k === "string" && /^(universe|game):[\w-]{1,64}$/.test(k);
  function cleanHome(raw) {
    const v = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}, hide = {};
    if (v.hide && typeof v.hide === "object" && !Array.isArray(v.hide)) {
      for (const [k, x] of Object.entries(v.hide).slice(0, 5000)) if (isHomeKey(k)) hide[k] = { name: cleanName(x && x.name) };
    }
    return {
      cat: typeof v.cat === "string" && Object.hasOwn(HOME_CATS, v.cat) ? v.cat : "",
      hide,
      pins: Array.isArray(v.pins) ? [...new Set(v.pins.filter(isHomeKey))].slice(0, 5000) : []
    };
  }
  function cleanMods(raw) {
    const out = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) for (const [id, x] of Object.entries(raw).slice(0, 5000)) if (isId(id) && MODS.includes(x)) out[id] = x;
    return out;
  }
  function cleanLib(raw) {
    const v = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const cats = Object.create(null);
    if (v.cats && typeof v.cats === "object") {
      for (const [id, c] of Object.entries(v.cats)) if (isId(id) && typeof c === "string" && Object.hasOwn(CATS, c)) cats[id] = c;
    }
    return {
      sort: typeof v.sort === "string" && Object.hasOwn(SORTS, v.sort) ? v.sort : "alchemy",
      cat: typeof v.cat === "string" && Object.hasOwn(CATS, v.cat) ? v.cat : "",
      order: Array.isArray(v.order) ? [...new Set(v.order.filter(isId))].slice(0, 5000) : [],
      pins: cleanOrders(v.pins), // order of the "Pinned" carousels: { library or universeId: [ids] }
      cats,
      forms: v.forms !== false, // also hide in game forms
      off: Array.isArray(v.off) ? [...new Set(v.off.filter(isId))].slice(0, 5000) : [], // universes whose custom order is set aside
      mods: cleanMods(v.mods), // sort of the modules: { universeId: "newest", "oldest", "az" or "za" }
      views: cleanViews(v.views), // sort and filter of the Games and Characters pages
      home: cleanHome(v.home)
    };
  }
  // Universes already seen: { id: [name, system name, system key] }, to recognize them in the list of a game form
  function cleanKnown(raw) {
    const out = Object.create(null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [id, v] of Object.entries(raw).slice(0, 5000)) if (isId(id) && Array.isArray(v)) out[id] = [0, 1, 2].map((i) => String(v[i] || "").slice(0, 200));
    return out;
  }
  let known = Object.create(null);
  let items = {}, orders = Object.create(null), lib = cleanLib(null);
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (_) {}
    items = cleanItems(d && d.items);
    orders = cleanOrders(d && d.orders);
    lib = cleanLib(d && d.library);
    known = cleanKnown(d && d.known);
    if (d && d.library && d.library.system) store(); // system filter of an early version, removed
  }
  load();
  let reveal = false; // temporary display of the hidden items, never stored

  function store() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ version: 1, items, orders, library: lib, known })); return true; }
    catch (_) { return false; }
  }
  let saveFailed = false; // shown in the toolbar
  function save() {
    saveFailed = !store();
    scan();
  }
  // Another tab changed the list
  window.addEventListener("storage", (e) => {
    if (e.key === STORE_KEY) { load(); scan(); }
  });

  // ---------- Recognizing a card ----------
  const onSupportedPage = () =>
    /^\/library(\/|$)/.test(location.pathname) ||
    (/^\/universe\/[^/]+/.test(location.pathname) && !/\/module(\/|$)/.test(location.pathname));

  // Home page: only the "Jump Back In" carousel is ours, recognized by the id Alchemy gives it, never by its title or its place.
  // Everything else on that page (the featured banner, also a carousel, the news...) is left alone.
  const onHome = () => /^\/(home\/?)?$/.test(location.pathname);
  const isJumpBack = (grid) => {
    for (let f = fiberOf(grid), n = 0; f && n < 12; f = f.return, n++) {
      const p = f.memoizedProps;
      if (p && typeof p === "object" && typeof p.id === "string" && p.id) return p.id === "jump-back-in";
    }
    return false;
  };
  let homeGrid = null; // looked up at each scan
  const findHomeGrid = () => (onHome() ? [...document.querySelectorAll('[data-id="paged-grid"]')].find((g) => !inModal(g) && isJumpBack(g)) || null : null);
  const inHome = (col) => !!homeGrid && homeGrid.contains(col);
  // Card of a column this script may act on, or null
  const pageEntity = (col) => {
    if (onSupportedPage()) return entityOf(col);
    const ent = inHome(col) ? entityOf(col) : null;
    return ent && isHomeKey(ent.key) ? ent : null;
  };
  // Hidden here: on the home page, what is hidden in the library, plus what is hidden from this section only
  const isHidden = (key) => Object.hasOwn(items, key) || (onHome() && Object.hasOwn(lib.home.hide, key));

  // ---------- Home page: what no longer exists ----------
  // Alchemy keeps deleted games and universes in "Jump Back In". Yours are compared with your library: absent from it = deleted.
  // Only what is yours is judged (games you run, universes you own): a game you play in or a universe of somebody else is never left out.
  // In memory only. Without a proper answer, nothing is left out.
  let gone = new Set(); // keys judged deleted
  let judged = new Set(); // keys already compared since the page was opened
  let goneFor = "", goneBusy = false, goneRetry = 0;
  const isMine = (ent) => {
    const me = myId(), d = ent.data;
    if (!me || !d) return false;
    if (ent.key.startsWith("game:")) return Array.isArray(d.gms) && d.gms.some((g) => g && g._id === me);
    return Array.isArray(d.collaborators) && d.collaborators.some((c) => c && c.userId === me && c.role === "owner");
  };
  function checkGone() {
    if (!homeGrid) { judged = new Set(); return; } // compared again at the next visit
    if (goneFor !== myId()) { goneFor = myId(); gone = new Set(); judged = new Set(); }
    if (goneBusy || Date.now() < goneRetry) return;
    const mine = [...homeGrid.querySelectorAll('[data-id="paged-grid-column"]')].map(pageEntity).filter((ent) => ent && isMine(ent)).map((ent) => ent.key);
    const ask = mine.filter((k) => !judged.has(k));
    if (!ask.length) return;
    goneBusy = true;
    const me = goneFor;
    readLibrary().then((lists) => {
      if (me !== myId()) return;
      for (const k of mine) { // only the cards seen before the question: a game created since is not in the answer
        const [kind, id] = k.split(":");
        if (lists[kind].size && !lists[kind].has(id)) gone.add(k); else gone.delete(k);
        judged.add(k);
      }
    }).catch(() => { goneRetry = Date.now() + 30000; }).finally(() => { goneBusy = false; scheduleScan(); });
  }

  const fiberOf = (el) => {
    const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$"));
    return k ? el[k] : null;
  };

  // Universe data read from the column: available even before the card is drawn
  const onUniverses = () => /^\/library\/universes\/?$/.test(location.pathname);
  const seenProps = new WeakMap(); // props already searched -> universe found
  function findUniverse(props) {
    if (!props || typeof props !== "object") return null;
    if (seenProps.has(props)) return seenProps.get(props);
    let found = null, left = 300;
    const walk = (v, depth) => {
      if (found || !v || typeof v !== "object" || depth > 12 || left-- <= 0) return;
      if (v.__typename === "Universe" && isId(v._id)) { found = v; return; }
      if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
      for (const k of ["universe", "item", "props", "children"]) walk(v[k], depth + 1);
    };
    walk(props, 0);
    seenProps.set(props, found);
    return found;
  }
  function findListed(props, kind) {
    let found = null, left = 60;
    const walk = (v, depth) => {
      if (found || !v || typeof v !== "object" || depth > 6 || left-- <= 0) return;
      if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
      const d = v[kind];
      if (d && typeof d === "object" && isId(d._id) && typeof d.name === "string") { found = d; return; }
      walk(v.props, depth + 1);
      walk(v.children, depth + 1);
    };
    walk(props, 0);
    return found;
  }
  function universeOf(column) {
    if (!column.parentElement || !column.parentElement.matches('[data-id="grid"],[data-id="paged-grid-page"]')) return null;
    const f = fiberOf(column);
    return f ? findUniverse(f.memoizedProps) || findUniverse(f.return && f.return.memoizedProps) : null;
  }

  function entityOf(column) {
    if (onUniverses()) {
      const u = universeOf(column);
      if (u) return { key: "universe:" + u._id, name: u.name || tx("unnamed"), data: u };
    }
    const card = column.querySelector(CARD);
    if (card && card.closest(COLUMN) !== column) return null; // layout column, not a card
    if (card) {
      for (let f = fiberOf(card), n = 0; f && f.stateNode !== column && n < 80; f = f.return, n++) {
        const p = f.memoizedProps;
        if (!p || typeof p !== "object") continue;
        for (const kind of Object.keys(KINDS)) {
          const v = p[kind];
          if (v && typeof v === "object" && typeof v._id === "string") {
            return { key: kind + ":" + v._id, name: v.name || v.title || tx("unnamed"), data: v };
          }
        }
      }
      return null;
    }
    // Card not drawn yet: its data is already in the column, otherwise Alchemy gives the id to the column itself
    const page = listPage() || (onModulesTab() ? { kind: "module" } : null);
    if (page) {
      const f = fiberOf(column), d = f && (findListed(f.memoizedProps, page.kind) || findListed(f.return && f.return.memoizedProps, page.kind));
      if (d) return { key: page.kind + ":" + d._id, name: d.name || tx("unnamed"), data: d };
    }
    for (let f = fiberOf(column), n = 0; f && n < 4; f = f.return, n++) {
      if (typeof f.key !== "string") continue;
      const kind = Object.keys(KINDS).find((k) => Object.hasOwn(items, k + ":" + f.key));
      if (!kind && sortKind() && (orders[viewKey()] || []).includes(f.key)) return { key: sortKind() + ":" + f.key, name: "" };
      return kind ? { key: kind + ":" + f.key, name: items[kind + ":" + f.key].name } : null;
    }
    return null;
  }

  // Games and Characters pages, in the library or in a universe: { kind, key } or null
  function listPage() {
    const m = /^\/(?:library|universe\/([\w-]+))\/(games|characters)\/?$/.exec(location.pathname);
    return m && { kind: m[2] === "games" ? "game" : "character", key: (m[1] ? m[1] + "_" : "") + m[2] };
  }
  const viewKey = () => { const p = listPage(); return p ? p.key : pageUniverseId(); };
  const NO_VIEW = { sort: "alchemy", cat: "" };
  const view = () => { const p = listPage(); return (p && lib.views[p.key]) || NO_VIEW; };
  function setView(change) {
    const p = listPage();
    if (!p) return;
    const v = { ...view(), ...change };
    if (v.sort === "alchemy" && !v.cat) delete lib.views[p.key]; else lib.views[p.key] = v;
  }
  const pageSort = () => (onUniverses() ? lib.sort : view().sort);
  const setPageSort = (sort) => { if (onUniverses()) lib.sort = sort; else setView({ sort }); };

  // ---------- Current page: the panel only lists what is hidden here ----------
  const LIBRARY_TABS = { universes: "universe", games: "game", characters: "character", modules: "module" };
  const pageUniverseId = () => (/^\/universe\/([\w-]+)/.exec(location.pathname) || [])[1] || null;
  let pageUniverseName = ""; // read from the cards, for older items stored without a universe id

  function isOnPage(key, v) {
    const kind = key.split(":")[0];
    const id = pageUniverseId();
    if (id) {
      if (kind === "universe") return false;
      if (hiddenHere.has(key)) return true; // its card is on this page
      const tab = (/^\/universe\/[\w-]+\/([\w-]+)/.exec(location.pathname) || [])[1] || "modules";
      if (LIBRARY_TABS[tab] !== kind) return false;
      return v.parentId ? v.parentId === id : !!v.parent && v.parent === pageUniverseName;
    }
    const tab = (/^\/library\/([\w-]+)/.exec(location.pathname) || [])[1] || "universes";
    return !Object.hasOwn(LIBRARY_TABS, tab) || LIBRARY_TABS[tab] === kind;
  }

  let hiddenHere = new Set(); // hidden items whose card is on the page (filled by scan)
  let lastPath = "", pathSince = 0;
  function trackPage() {
    if (location.pathname === lastPath) return;
    closeMenu();
    closeSheet(false);
    closeTile();
    unfolded = false;
    lastPath = location.pathname;
    pathSince = Date.now();
    pageUniverseName = "";
  }

  // ---------- Applying the changes ----------
  const setAttr = (el, name, value) => {
    if (value == null) { if (el.hasAttribute(name)) el.removeAttribute(name); }
    else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  };

  function scan() {
    const t0 = performance.now();
    scanPage();
    window.__ALCHEMY_MASQUAGE__ = { scanMs: performance.now() - t0 }; // duration of the last pass, for diagnosis
  }
  // The dictionary was loaded, changed or switched off: our texts are written again
  let lastDict = null;
  function followDictionary() {
    const c = translator(), dict = c && c.dict;
    if (dict === lastDict) return;
    lastDict = dict;
    lineSig = "";
    for (const n of document.querySelectorAll(".amasq-wing,.amasq-extra")) n.remove();
    for (const n of document.querySelectorAll(".amasq-cat")) { n.dataset.sig = ""; setSaid(n, TIP, tx("type.title")); }
  }
  function scanPage() {
    trackPage();
    followDictionary();
    homeGrid = findHomeGrid();
    if (tipOf && !tipOf.isConnected) hideTip();
    checkGone();
    const pageId = pageUniverseId();
    let learned = false;
    hiddenHere = new Set();
    const grids = new Set();
    let changed = false;
    const perGrid = new Map();

    for (const col of document.querySelectorAll(COLUMN)) {
      if (inModal(col)) continue; // forms have their own rules
      const ent = pageEntity(col);
      const dead = !!ent && inHome(col) && gone.has(ent.key);
      const hidden = !!ent && !dead && isHidden(ent.key);
      if (ent && pageId && !ent.key.startsWith("universe:")) {
        const known = items[ent.key];
        if (!pageUniverseName || (hidden && !known.parentId)) {
          const u = parentOf(col, ent);
          if (u.id === pageId && u.name) pageUniverseName = u.name;
          // Item stored by an early version: remember its universe
          if (hidden && !known.parentId && u.id) {
            known.parentId = u.id;
            if (!known.parent) known.parent = u.name;
            learned = true;
          }
        }
      }
      if (dead !== col.hasAttribute("data-amasq-gone")) { setAttr(col, "data-amasq-gone", dead ? "1" : null); changed = true; }
      if (hidden) hiddenHere.add(ent.key);
      if (ent) { const g = col.closest('[data-id="grid"],[data-id="paged-grid"]'); if (g) grids.add(g); }
      const state = hidden ? (reveal ? "dim" : "off") : null;
      if (col.getAttribute("data-amasq") !== state) { setAttr(col, "data-amasq", state); changed = true; }

      // Our actions join Alchemy's own "•••" menu. Without one, the card gets a button of ours
      let btn = col.querySelector(":scope > .amasq-btn");
      const spotOf = ent && col.querySelector(CARD);
      if (spotOf && ![...spotOf.children].some((n) => !n.matches(".amasq-wing")) && !col.querySelector('[data-id="card-hover-menu"]')) {
        if (!btn) { btn = makeCardButton(); col.appendChild(btn); }
        setSaid(btn, "aria-label", tx("tile.actions", { name: ent.name }));
      } else if (btn) btn.remove();
      dressDots(col, ent);
      const pinned = !!ent && inHome(col) && lib.home.pins.includes(ent.key);
      let pin = col.querySelector(":scope > .amasq-pin");
      setAttr(col, "data-amasq-pin", pinned ? "1" : null);
      if (pinned) {
        if (!pin) { pin = makePin(); col.appendChild(pin); }
        setSaid(pin, "aria-label", tx("tile.of", { action: tx("home.unpin"), name: ent.name }));
        setSaid(pin, TIP, tx("home.unpin"));
      } else if (pin) pin.remove();
      if (hidden) {
        const grid = col.closest('[data-id="grid"],[data-id="paged-grid"]');
        if (grid) perGrid.set(grid, (perGrid.get(grid) || 0) + 1);
      }
    }

    pageGrids = [...grids];
    if (applyLibrary()) changed = true;
    if (applyOrder()) changed = true;
    fillRows();

    // Carousels: the remaining cards follow each other instead of leaving gaps
    for (const grid of document.querySelectorAll('[data-id="paged-grid"]')) {
      const page = grid.querySelector(':scope > [data-id="paged-grid-page"]');
      const flow = ((!reveal && perGrid.has(grid)) || filteredGrids.has(grid) || orderedPins.has(grid)) && page;
      if (flow) {
        const m = /repeat\((\d+)/.exec(page.style.gridTemplateColumns);
        const n = m ? m[1] : "3";
        if (grid.style.getPropertyValue("--amasq-n") !== n) grid.style.setProperty("--amasq-n", n);
      }
      setAttr(grid, "data-amasq-flow", flow ? "1" : null);
    }

    // "· 3 hidden" next to the section title
    const counted = new Set();
    for (const [grid, n] of perGrid) {
      const mask = grid.closest('[data-id="paged-grid-mask"]') || grid; // carousel: one more block around the cards
      const title = mask.parentElement && [...mask.parentElement.querySelectorAll(":scope > div button")].find((b) => !b.closest("#amasq-line")); // never a button of our toolbar
      if (!title || title.contains(grid) || grid.contains(title)) continue;
      counted.add(title);
      setAttr(title, "data-amasq-count", "· " + tx("hidden.short", { n }));
    }
    for (const t of document.querySelectorAll("[data-amasq-count]")) if (!counted.has(t)) t.removeAttribute("data-amasq-count");

    if (learned || learnedNames) store();
    learnedNames = false;
    scanForms();
    dressMenus();
    renderLine();

    // Alchemy updates the state of its carousel arrows on this event
    if (changed) window.dispatchEvent(new Event("resize"));
  }

  // ---------- Order of the modules of a universe ----------
  // Nothing is moved in the page: the CSS "order" property is enough, and Alchemy knows nothing about it.
  const onModulesTab = () => /^\/universe\/[\w-]+(\/modules)?\/?$/.test(location.pathname);
  const NATIVE_DND = "[data-rbd-droppable-id],[data-rbd-draggable-id]"; // Alchemy's own drag and drop (homebrew universes)

  const sortKind = () => (onUniverses() ? "universe" : onModulesTab() ? "module" : (listPage() || { kind: null }).kind);
  // A "Pinned" carousel has its own order: its cards are also in the other sections
  const pinKey = () => viewKey() || "library";
  const getOrder = (pin) => (pin ? lib.pins[pinKey()] : onUniverses() ? lib.order : orders[viewKey()]) || [];
  function setOrder(list, pin) {
    if (!pin && onUniverses()) { lib.order = list; return; }
    const map = pin ? lib.pins : orders, key = pin ? pinKey() : viewKey();
    if (list.length) map[key] = list; else delete map[key];
  }
  const hasOrder = () => !!(getOrder().length || getOrder(true).length);
  // Order of the modules of the current universe: "newest", "oldest", "az", "za", "mine" or "alchemy"
  function moduleSort() {
    const id = pageUniverseId();
    if (id && Object.hasOwn(lib.mods, id)) return lib.mods[id];
    return hasOrder() && !lib.off.includes(id) ? "mine" : "alchemy";
  }

  const collator = new Intl.Collator("fr", { sensitivity: "base", numeric: true });
  const sortName = (name) => String(name || "").trim().replace(/^(the|an|a)\s+(?=\S)/i, "");
  // An Alchemy id starts with its creation date (hexadecimal): the greatest is the newest. Any other form goes last
  const bornId = (id) => (/^[0-9a-f]{24}$/i.test(id) ? id.toLowerCase() : "");
  const byBirth = (a, b) => { const x = bornId(a.id), y = bornId(b.id); return x === y ? 0 : x < y ? 1 : -1; };
  const byName = (a, b) => collator.compare(sortName(a.name), sortName(b.name));

  // Sections to arrange: [{ grid, cols: [{ col, id, name }] in displayed order, rest: columns without a module }]
  function sections() {
    const kind = sortKind();
    if (!kind) return [];
    const ranks = [false, true].map((pin) => new Map(getOrder(pin).map((id, i) => [id, i])));
    const mode = kind !== "module" ? pageSort() : moduleSort();
    const out = [];
    for (const grid of document.querySelectorAll('[data-id="grid"],[data-id="paged-grid"]')) {
      const pin = grid.matches('[data-id="paged-grid"]'), rank = ranks[+pin];
      if (inModal(grid) || grid.closest(NATIVE_DND) || grid.querySelector(NATIVE_DND)) continue;
      const cols = [], rest = [];
      for (const col of pin ? grid.querySelectorAll('[data-id="paged-grid-column"]') : grid.children) {
        if (!col.matches(COLUMN)) continue;
        const ent = entityOf(col);
        if (ent && ent.key.startsWith(kind + ":")) cols.push({ col, id: ent.key.slice(kind.length + 1), name: ent.name, data: ent.data });
        else rest.push(col);
      }
      if (!cols.length) continue;
      const pos = (c) => (rank.has(c.id) ? rank.get(c.id) : Infinity); // unknown module: at the end
      if (mode === "mine") cols.sort((a, b) => (pos(a) === pos(b) ? 0 : pos(a) - pos(b)));
      if (mode === "az") cols.sort(byName);
      if (mode === "za") cols.sort((a, b) => byName(b, a));
      if (mode === "newest" || mode === "oldest") {
        // Same rule as Alchemy: release date, otherwise creation date; without a date, at the end
        const date = (c) => { const d = c.data || {}, t = new Date(d.releaseDate || d.createdAt || NaN).getTime(); return Number.isNaN(t) ? null : t; };
        cols.sort((a, b) => { const x = date(a), y = date(b); return x === null || y === null ? (x === null) - (y === null) : mode === "newest" ? y - x : x - y; });
      }
      if (mode === "recent") cols.reverse().sort(byBirth);
      if (mode === "system") {
        for (const c of cols) c.sys = systemOf(c.data || {}, kind);
        cols.sort((a, b) => a.sys.last - b.sys.last || collator.compare(a.sys.label, b.sys.label) || byName(a, b));
      }
      out.push({ grid, pin, cols, rest, ordered: mode === "mine" ? cols.some((c) => rank.has(c.id)) : mode !== "alchemy" });
    }
    return out;
  }
  const isKept = (c) => c.col.getAttribute("data-amasq") !== "off";
  const isShown = (c) => isKept(c) && !c.col.hasAttribute("data-amasq-filter");
  const canSort = () => sections().some((s) => s.cols.filter(isKept).length > 1);

  let orderedPins = new Set(); // carousels whose card order changes
  function applyOrder() {
    if (sorting && location.pathname !== sortPath) stopSort();
    let changed = false;
    orderedPins = new Set();
    const seen = new Set();
    const put = (col, value) => {
      seen.add(col);
      if (col.style.order !== value) { col.style.order = value; changed = true; }
      setAttr(col, "data-amasq-order", "1");
    };
    for (const s of sections()) {
      if (s.pin && (s.ordered || sorting)) orderedPins.add(s.grid);
      if (s.ordered) {
        s.cols.forEach((c, i) => put(c.col, String(i + 1)));
        for (const col of s.rest) put(col, "99999"); // empty cells of the last row
      }
      setAttr(s.grid, "data-amasq-ordered", s.ordered ? "1" : null);
      if (sorting) dressSection(s);
    }
    if (homeGrid) {
      const cols = [...homeGrid.querySelectorAll('[data-id="paged-grid-column"]')].map((col) => ({ col, ent: pageEntity(col) }));
      const pins = lib.home.pins, rank = (c) => (c.ent ? (pins.includes(c.ent.key) ? pins.indexOf(c.ent.key) : pins.length) : pins.length + 1);
      const ordered = cols.some((c) => c.ent && pins.includes(c.ent.key));
      if (ordered) {
        orderedPins.add(homeGrid);
        cols.sort((a, b) => rank(a) - rank(b)).forEach((c, i) => put(c.col, String(i + 1))); // the others keep Alchemy's order
      }
      setAttr(homeGrid, "data-amasq-ordered", ordered ? "1" : null);
    }
    for (const col of document.querySelectorAll("[data-amasq-order]")) {
      if (seen.has(col)) continue;
      col.style.order = "";
      col.removeAttribute("data-amasq-order");
      changed = true;
    }
    return changed;
  }

  // Alchemy completes the last row of a grid with empty cells. When cards are hidden or filtered, the row is completed again, the same way
  const BLANK = '[data-id="card-placeholder"]';
  function fillRows() {
    const used = new Set();
    for (const grid of document.querySelectorAll('[data-id="grid"]')) {
      if (!onSupportedPage() || inModal(grid) || grid.closest(NATIVE_DND) || grid.querySelector(NATIVE_DND)) continue;
      if (!grid.querySelector(':scope>[data-amasq="off"],:scope>[data-amasq-filter]')) continue;
      const cells = [...grid.children].filter((n) => n.matches(COLUMN)), isBlank = (n) => !!n.querySelector(":scope>" + BLANK);
      const shows = (n) => n.getAttribute("data-amasq") !== "off" && !n.hasAttribute("data-amasq-filter");
      const cards = cells.filter((n) => !isBlank(n) && shows(n)).length, theirs = cells.filter((n) => isBlank(n) && shows(n));
      const tracks = getComputedStyle(grid).gridTemplateColumns, n = tracks === "none" ? 0 : tracks.split(" ").length;
      if (!cards || n < 2) continue;
      used.add(grid);
      const need = (n - cards % n) % n;
      theirs.forEach((c, i) => setAttr(c, "data-amasq-spare", i < need ? null : "1"));
      const ours = [...grid.querySelectorAll(":scope>.amasq-blank")], more = Math.max(0, need - theirs.length);
      for (const c of ours.splice(more)) c.remove();
      const model = document.querySelector(COLUMN.split(",").map((c) => c + ">" + BLANK).join(","));
      while (ours.length < more) {
        const c = el("div", { className: (model ? model.parentElement.className : "w-full") + " amasq-blank", "aria-hidden": "true" },
          el("div", { className: model ? model.className : "size-full rounded-outer bg-white/[0.02] backdrop-blur-card" }));
        grid.append(c);
        ours.push(c);
      }
      if (ours.length && ours.some((c) => c.nextElementSibling && !c.nextElementSibling.matches(".amasq-blank"))) grid.append(...ours); // Alchemy added cards after them
    }
    for (const c of document.querySelectorAll(".amasq-blank,[data-amasq-spare]")) {
      if (used.has(c.parentElement)) continue;
      if (c.matches(".amasq-blank")) c.remove(); else c.removeAttribute("data-amasq-spare");
    }
  }

  // Puts module `id` right before or after `target` in its section
  function moveModule(section, id, target, after) {
    if (id === target) return false;
    const before = section.cols.map((c) => c.id);
    const seq = before.filter((x) => x !== id);
    const at = seq.indexOf(target);
    if (at < 0) return false;
    seq.splice(at + (after ? 1 : 0), 0, id);
    if (seq.join() === before.join()) return false;
    // The other sections keep their places in the list
    const mine = new Set(seq), queue = [...seq];
    const list = getOrder(section.pin).map((x) => (mine.has(x) ? queue.shift() : x));
    remember();
    setOrder([...list, ...queue], section.pin);
    save();
    const c = section.cols.find((x) => x.id === id);
    const shown = sections().find((s) => s.grid === section.grid).cols.filter(isShown);
    say(tx("say.position", { name: c.name, at: shown.findIndex((x) => x.id === id) + 1, total: shown.length }));
    return true;
  }

  // ---------- Game forms: hidden items are no longer offered ----------
  // "New Game" (starter modules, list of game universes) and "Edit Game" (content universes).
  // Display only: no switch is ever operated, and whatever is enabled or selected always stays visible.
  const MODAL = '[data-id="modal-wrapper"]';
  const inModal = (n) => !!n.closest(MODAL);
  const formStates = new WeakMap(); // window -> { show: everything revealed, kept: items seen enabled since it opened }
  const formState = (modal) => { if (!formStates.has(modal)) formStates.set(modal, { show: false, kept: new Set() }); return formStates.get(modal); };
  const plainName = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&amp;/g, "").replace(/[^\p{L}\p{N}]/gu, "");
  const isHiddenUniverse = (id) => Object.hasOwn(items, "universe:" + id);

  // Card with a switch: { cell, key, off: hidden, on: enabled } or null
  function formCard(sw, modal) {
    const grid = sw.closest('[data-id="grid"]');
    if (!grid || !modal.contains(grid)) return null;
    let cell = sw, found = null, on = sw.getAttribute("aria-checked") !== "false";
    while (cell.parentElement !== grid) cell = cell.parentElement;
    for (let f = fiberOf(sw), n = 0; f && n < 120; f = f.return, n++) {
      const p = f.memoizedProps;
      if (!p || typeof p !== "object") continue;
      if (!found) {
        if (n > 40) return null;
        const m = p.ownedModule, u = p.universe;
        if (m && isId(m._id)) found = { key: "module:" + m._id, id: m._id, off: Object.hasOwn(items, "module:" + m._id) || isHiddenUniverse(m.universeId) };
        else if (u && isId(u._id) && Object.keys(p).every((k) => k === "universe" || k === "readonly")) found = { key: "universe:" + u._id, id: u._id, off: isHiddenUniverse(u._id) };
      } else { // what the form itself considers enabled
        const input = p.value && p.value.input;
        if (!input || !Array.isArray(input.universes)) continue;
        if (found.key.startsWith("universe:") ? input.universes.includes(found.id) : Array.isArray(input.modules) && input.modules.some((m) => m && m._id === found.id)) on = true;
        break;
      }
    }
    return found && { ...found, cell, grid, on };
  }

  // Universe behind a row of the "Game Universe" list. By id first; by name only as a fallback, and only when unambiguous
  function universeOfOption(option, systems) {
    const [name, id] = String(option.value || "").split("|");
    const sys = systems.find((s) => s && s.name === name && (id ? s.universeId === id : s.key !== "custom"));
    for (const x of [id, sys && sys.universeId]) if (isId(x) && (isHiddenUniverse(x) || known[x])) return x;
    if (/^dungeonsdragons5e(2014)?$/.test(plainName(option.label || name))) return DND5E;
    const all = new Map(Object.entries(known));
    for (const [k, v] of Object.entries(items)) if (k.startsWith("universe:") && !all.has(k.slice(9))) all.set(k.slice(9), [v.name, "", ""]);
    const wanted = new Set([name, option.label].map(plainName).filter(Boolean));
    for (let i = 0; i < 3; i++) {
      const hits = [...all].filter(([, v]) => v[i] && v[i] !== "none" && v[i] !== "custom" && wanted.has(plainName(v[i])));
      if (hits.length) return hits.length === 1 ? hits[0][0] : null;
    }
    return null;
  }
  function pickerSystems(row) {
    for (let f = fiberOf(row), n = 0; f && n < 200; f = f.return, n++) {
      const p = f.memoizedProps;
      if (p && p.searchable && Array.isArray(p.ownedSystems)) return [...p.ownedSystems, ...(Array.isArray(p.unownedSystems) ? p.unownedSystems : [])];
    }
    return null;
  }
  function optionOf(row) {
    for (let f = fiberOf(row), n = 0; f && n < 6; f = f.return, n++) {
      const o = f.memoizedProps && f.memoizedProps.option;
      if (o && typeof o === "object" && typeof o.value === "string") return o;
    }
    return null;
  }

  function scanForms() {
    const marks = new Map(), links = new Map();
    const modals = lib.forms && onSupportedPage() ? [...document.querySelectorAll(MODAL)].filter((m) => !m.hidden) : [];
    const mark = (node, off, host, state) => {
      if (!off) return;
      const l = links.get(host) || { n: 0, state };
      l.n++;
      links.set(host, l);
      if (!state.show) marks.set(node, reveal ? "dim" : "off");
    };
    for (const modal of modals) {
      const state = formState(modal);
      for (const sw of modal.querySelectorAll('[role="switch"],[data-id="switch"]')) {
        const c = formCard(sw, modal);
        if (!c) continue;
        if (c.on) state.kept.add(c.key);
        mark(c.cell, c.off && !state.kept.has(c.key), c.grid, state);
      }
    }
    if (modals.length) {
      const state = formState(modals[modals.length - 1]);
      for (const list of document.querySelectorAll('[role="listbox"]')) {
        const rows = [...list.querySelectorAll('[role="option"][data-option-index]')];
        const systems = rows.length ? pickerSystems(rows[0]) : null;
        if (!systems) continue;
        for (const row of rows) {
          const o = optionOf(row), id = o && universeOfOption(o, systems);
          mark(row, !!id && isHiddenUniverse(id) && row.getAttribute("aria-selected") !== "true", list.parentElement, state);
        }
      }
    }
    for (const n of document.querySelectorAll("[data-amasq-form]")) if (!marks.has(n)) n.removeAttribute("data-amasq-form");
    for (const [n, v] of marks) setAttr(n, "data-amasq-form", v);
    for (const n of document.querySelectorAll(".amasq-more")) if (!links.has(n.parentElement)) n.remove();
    for (const [host, { n, state }] of links) {
      let b = host.querySelector(":scope > .amasq-more");
      if (!b) {
        b = el("button", { type: "button", className: "amasq-more", onclick: (e) => { e.stopPropagation(); const s = b.amasqState; s.show = !s.show; scanForms(); } });
        b.addEventListener("mousedown", (e) => e.preventDefault()); // the search field keeps the focus
        host.appendChild(b);
      }
      b.amasqState = state;
      const text = tx(state.show ? "hidden.shownHide" : reveal ? "hidden.shown" : "hidden.show", { n });
      if (b.amasqText !== text) b.textContent = b.amasqText = text; // compared with our own last text: A-Translator may have translated it
    }
    nudge();
  }

  // Keyboard in the list: the current choice never stops on a hidden row
  function pickerOf(input) {
    if (!input || !input.matches || !input.matches('[role="combobox"][aria-controls]')) return null;
    const list = document.getElementById(input.getAttribute("aria-controls"));
    if (!list || !list.querySelector('[data-amasq-form="off"]')) return null;
    const rows = [...list.querySelectorAll('[role="option"]')];
    return { rows, at: rows.findIndex((r) => r.id && r.id === input.getAttribute("aria-activedescendant")), free: (r) => r.getAttribute("data-amasq-form") !== "off" };
  }
  const press = (input, key, times) => { for (let i = 0; i < times; i++) input.dispatchEvent(new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true })); };
  function nudge() {
    const input = document.activeElement, p = pickerOf(input);
    if (!p || p.at < 0 || p.free(p.rows[p.at])) return;
    const down = p.rows.findIndex((r, i) => i > p.at && p.free(r));
    if (down >= 0) { press(input, "ArrowDown", down - p.at); return; }
    for (let i = p.at - 1; i >= 0; i--) if (p.free(p.rows[i])) { press(input, "ArrowUp", p.at - i); return; }
  }
  window.addEventListener("keydown", (e) => {
    if (!e.isTrusted || e.isComposing || !/^(ArrowDown|ArrowUp|Enter)$/.test(e.key)) return;
    if (e.key === "Enter" && e.target.matches && e.target.matches('[role="combobox"]')) scanForms(); // rows that have just arrived
    const p = pickerOf(e.target);
    if (!p) return;
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.key === "Enter") { if (p.at < 0 || !p.free(p.rows[p.at])) stop(); return; }
    const step = e.key === "ArrowDown" ? 1 : -1;
    let i = p.at + step;
    while (i >= 0 && i < p.rows.length && !p.free(p.rows[i])) i += step;
    if (i < 0 || i >= p.rows.length) stop(); // nothing visible left on this side
    else press(e.target, e.key, Math.abs(i - p.at) - 1);
  }, true);

  // ---------- Library: types, systems, filter ----------
  const DND5E = "61df02aa3e52b500095712c7"; // the "Dungeons & Dragons 5E" universe itself is a game
  const autoCat = (u) => (u.systemKey === "none" ? "media" : u.systemKey === "5e" && u._id !== DND5E ? "supp" : "game");
  const catOf = (u) => lib.cats[u._id] || autoCat(u);

  // System of a universe: { id, label, last }
  function systemOf(d, kind) {
    let u = d;
    if (kind === "game") u = { systemKey: d.system && d.system.key, systemName: (d.system && d.system.name) || d.customSystemName };
    if (kind === "character") u = { systemKey: d.systemKey, systemName: !d.systemKey || d.systemKey === "custom" ? (known[d.universeId] || [])[0] : "" };
    const key = String(u.systemKey || "").trim();
    const text = String(u.systemName || u.systemAbbreviation || "").trim();
    if (key === "none" || (!key && !text)) return { id: "none", label: tx("system.none"), last: 1 };
    if (key === "5e") return { id: "5e", label: "D&D 5e", last: 0 };
    if (key === "custom" || !key) {
      return text ? { id: "custom:" + text.toLowerCase(), label: text, last: 0 } : { id: "custom", label: tx("system.custom"), last: 0 };
    }
    // The name is often missing: use the one of another universe with the same system, otherwise a tidied-up key
    if (text && !systemNames.has(key)) systemNames.set(key, text);
    if (!systemNames.has(key)) { const v = Object.values(known).find((x) => x[2] === key && x[1]); if (v) systemNames.set(key, v[1]); }
    return { id: key, label: systemNames.get(key) || key.replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase()), last: 0 };
  }
  const systemNames = new Map();

  // Account id, as Alchemy keeps it in the page. Without it, the GM and Player pills are not shown
  let meRaw = null, meId = "";
  function myId() {
    let raw = null;
    try { raw = localStorage.getItem("@alchemy/user"); } catch (_) {}
    if (raw === meRaw) return meId;
    meRaw = raw;
    meId = "";
    try { const u = JSON.parse(raw); meId = [u, u && u.user].flatMap((x) => (x && typeof x === "object" ? [x.userId, x._id, x.id] : [])).find(isId) || ""; } catch (_) {}
    return meId;
  }
  const groupOf = (kind, d) => kind === "character" ? (d.game && d.game._id ? "in" : "out") : (Array.isArray(d.gms) && d.gms.some((g) => g && g._id === myId()) ? "gm" : "player");
  const pageFilter = () => { const p = listPage(); return onUniverses() ? lib.cat : p && p.kind === "game" && !myId() ? "" : view().cat; };
  const filterOn = () => !sorting && !!pageFilter();
  const passes = (d) => { const p = listPage(); return p ? groupOf(p.kind, d) === view().cat : catOf(d) === lib.cat; };

  let learnedNames = false;
  let homeCounts = { "": 0, game: 0, universe: 0 };
  let filteredGrids = new Set(); // carousels where the filter removes cards
  function applyLibrary() {
    filteredGrids = new Set();
    const groups = new Map(), all = new Map(), off = new Set(), empty = new Set();
    const listed = listPage();
    if (onUniverses() || listed) {
      for (const col of document.querySelectorAll(COLUMN)) {
        const page = col.parentElement;
        if (inModal(col) || !page.matches('[data-id="grid"],[data-id="paged-grid-page"]')) continue;
        const grid = page.matches('[data-id="grid"]') ? page : page.closest('[data-id="paged-grid"]');
        if (!grid) continue;
        if (!groups.has(grid)) groups.set(grid, { cols: [], rest: [] });
        const ent = listed && entityOf(col);
        const u = listed ? (ent && ent.key.startsWith(listed.kind + ":") && ent.data) || null : universeOf(col);
        if (u) groups.get(grid).cols.push({ col, u }); else groups.get(grid).rest.push(col);
        if (u && !listed) {
          const v = [u.name, u.systemName, u.systemKey].map((x) => String(x || "").slice(0, 200));
          if (!known[u._id] || known[u._id].join("\n") !== v.join("\n")) { known[u._id] = v; learnedNames = true; }
        }
        if (u && !Object.hasOwn(items, (listed ? listed.kind : "universe") + ":" + u._id)) all.set(u._id, u); // hidden ones do not count
      }
      for (const [grid, g] of groups) if (!g.cols.length) groups.delete(grid); // not universes, or not loaded yet
      for (const { u } of [...groups.values()].flatMap((g) => g.cols)) systemOf(u, listed && listed.kind); // learns the system names
      if (filterOn()) {
        for (const [grid, g] of groups) {
          let kept = 0;
          for (const c of g.cols) {
            if (!passes(c.u)) off.add(c.col);
            else if (c.col.getAttribute("data-amasq") !== "off") kept++;
          }
          for (const col of g.rest) off.add(col); // empty cells at the end of the grid
          if (grid.matches('[data-id="paged-grid"]')) filteredGrids.add(grid);
          if (!kept) empty.add(grid);
        }
      }
    }
    if (homeGrid) {
      const cat = lib.home.cat;
      let kept = 0;
      homeCounts = { "": 0, game: 0, universe: 0 };
      if (homeGrid.querySelector("[data-amasq-gone]")) filteredGrids.add(homeGrid);
      for (const col of homeGrid.querySelectorAll('[data-id="paged-grid-column"]')) {
        const ent = pageEntity(col), kind = ent && ent.key.split(":")[0];
        if (ent && !isHidden(ent.key) && !gone.has(ent.key)) { homeCounts[""]++; homeCounts[kind]++; if (!cat || cat === kind) kept++; }
        if (cat && kind !== cat) off.add(col);
      }
      if (cat) filteredGrids.add(homeGrid);
      if (cat && !kept && homeCounts[""]) empty.add(homeGrid);
    }
    let changed = false;
    for (const col of document.querySelectorAll("[data-amasq-filter]")) if (!off.has(col)) { col.removeAttribute("data-amasq-filter"); changed = true; }
    for (const col of off) if (!col.hasAttribute("data-amasq-filter")) { col.setAttribute("data-amasq-filter", "1"); changed = true; }
    for (const g of document.querySelectorAll("[data-amasq-empty]")) if (!empty.has(g)) g.removeAttribute("data-amasq-empty");
    for (const g of empty) setAttr(g, "data-amasq-empty", tx(listed || homeGrid ? "empty.item" : "empty.universe"));
    pageUniverses = [...all.values()];
    return changed;
  }

  // Type of a universe, can be corrected while rearranging
  function dressCat(veil, u) {
    let tag = veil.querySelector(".amasq-cat");
    if (!tag) {
      tag = el("button", { type: "button", className: "amasq-cat", tip: tx("type.title"), "aria-haspopup": "menu", "aria-expanded": "false" }, el("span", {})); // opened by the click listener of the mode
      veil.append(tag);
    }
    const v = lib.cats[u._id] || "", label = v ? CATS[v] : tx("type.auto", { type: CATS[autoCat(u)] });
    const sig = u._id + label;
    if (tag.dataset.sig !== sig) {
      tag.dataset.sig = sig;
      tag.dataset.id = u._id;
      tag.dataset.auto = autoCat(u);
      tag.firstChild.textContent = label;
    }
    setSaid(tag, "aria-label", tx("type.of", { name: u.name || tx("unnamed") }) + ": " + label);
    setAttr(tag, "data-set", v ? "1" : null);
  }

  // ---------- Rearrange mode ----------
  let sorting = false, sortPath = "", grab = null;
  const TO_END = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M19 5l-7 7 7 7M6 5v14'/></svg>";
  const ARROW = "<svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M15 5l-7 7 7 7'/></svg>";

  function startSort() {
    if (sorting) return;
    if (!onModulesTab()) {
      // First time: start from the displayed order
      if (!getOrder().length) setOrder(sections().filter((s) => !s.pin).flatMap((s) => s.cols.map((c) => c.id)));
      setPageSort("mine");
    } else {
      const id = pageUniverseId();
      // First time, from a sort: start from what is displayed
      if (lib.mods[id] && !getOrder().length) setOrder(sections().filter((s) => !s.pin).flatMap((s) => s.cols.map((c) => c.id)));
      delete lib.mods[id];
      lib.off = lib.off.filter((x) => x !== id);
    }
    sorting = true;
    sortPath = location.pathname;
    closeMenu();
    steps = [];
    save();
  }

  function stopSort() {
    dropGrab();
    if (!sorting) return;
    sorting = false;
    steps = [];
    if (!lib.order.length && !(lib.pins.library || []).length && lib.sort === "mine") lib.sort = "alchemy";
    for (const [k, v] of Object.entries(lib.views)) if (v.sort === "mine" && !orders[k] && !lib.pins[k]) { if (v.cat) v.sort = "alchemy"; else delete lib.views[k]; }
    store();
    for (const n of document.querySelectorAll(".amasq-sort")) n.remove();
    scheduleScan(); // the suspended filter resumes
  }

  // Announcement for screen readers, not visible
  function say(text) {
    let n = document.getElementById("amasq-say");
    if (!n) { n = el("span", { id: "amasq-say", role: "status" }); document.body.appendChild(n); }
    n.textContent = text;
  }

  let steps = []; // previous orders, as long as the mode is on
  const remember = () => steps.push([getOrder(), getOrder(true)]);
  function undoStep() {
    const last = steps.pop();
    if (!last) return;
    setOrder(last[0]);
    setOrder(last[1], true);
    save();
    say(tx("say.undone"));
  }
  function resetOrder() {
    if (!hasOrder()) return;
    remember();
    setOrder([]);
    setOrder([], true);
    save();
    say(tx("say.reset"));
  }

  // Veil over each card during the mode: it holds the arrows and prevents the card from opening
  function dressSection(s) {
    const shown = s.cols.filter(isShown);
    for (const c of s.cols) {
      let veil = c.col.querySelector(":scope > .amasq-sort");
      const i = shown.indexOf(c);
      if (i < 0) { if (veil) veil.remove(); continue; }
      if (!veil) {
        veil = el("div", { className: "amasq-sort" },
          el("button", { type: "button", className: "amasq-mv", innerHTML: ARROW }),
          el("button", { type: "button", className: "amasq-mv amasq-next", innerHTML: ARROW }),
          el("button", { type: "button", className: "amasq-mv amasq-far", innerHTML: TO_END }),
          el("button", { type: "button", className: "amasq-mv amasq-far amasq-next", innerHTML: TO_END }));
        c.col.appendChild(veil);
      }
      const [prev, next, head, tail] = veil.children;
      for (const [b, label, stop] of [[head, "arrange.first", i === 0], [tail, "arrange.last", i === shown.length - 1]]) {
        setSaid(b, "aria-label", tx(label + "Of", { name: c.name }));
        setSaid(b, TIP, tx(label));
        setAttr(b, "aria-disabled", stop ? "true" : null);
      }
      if (c.data && c.data.__typename === "Universe" && onUniverses()) dressCat(veil, c.data);
      setSaid(prev, "aria-label", tx("arrange.prev", { name: c.name }));
      setSaid(next, "aria-label", tx("arrange.next", { name: c.name }));
      setAttr(prev, "aria-disabled", i === 0 ? "true" : null);
      setAttr(next, "aria-disabled", i === shown.length - 1 ? "true" : null);
    }
    for (const col of s.rest) { const v = col.querySelector(":scope > .amasq-sort"); if (v) v.remove(); }
  }

  const sortTarget = (e) => (sorting && e.target.closest ? e.target.closest(':is([data-id="column"],[data-id="paged-grid-column"]):has(>.amasq-sort)') : null);
  function locate(col) {
    for (const s of sections()) { const c = s.cols.find((x) => x.col === col); if (c) return { s, c }; }
    return null;
  }

  // During the mode, Alchemy receives no click made on a card
  for (const type of ["mousedown", "mouseup", "pointerup", "touchstart", "touchend", "dblclick", "auxclick", "dragstart", "contextmenu"]) {
    window.addEventListener(type, (e) => {
      if (!sortTarget(e)) return;
      e.stopPropagation();
      if (!type.startsWith("touch") && e.cancelable && !e.target.closest(".amasq-cat")) e.preventDefault();
    }, { capture: true, passive: false });
  }
  window.addEventListener("click", (e) => {
    const col = sortTarget(e);
    if (!col) return;
    e.stopPropagation();
    e.preventDefault();
    const cat = e.target.closest(".amasq-cat");
    if (cat) { toggleMenu("type", cat); return; }
    const b = e.target.closest(".amasq-mv");
    const hit = b && b.getAttribute("aria-disabled") !== "true" && locate(col);
    if (!hit) return;
    const shown = hit.s.cols.filter(isShown), after = b.classList.contains("amasq-next");
    const other = b.classList.contains("amasq-far") ? shown[after ? shown.length - 1 : 0] : shown[shown.indexOf(hit.c) + (after ? 1 : -1)];
    if (other && moveModule(hit.s, hit.c.id, other.id, after)) col.scrollIntoView({ block: "nearest" });
  }, true);
  window.addEventListener("keydown", (e) => {
    if (!sorting || menu) return; // an open menu handles the keys itself
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (grab && grab.on) dropGrab(); else stopSort();
    } else if ((e.key === "Enter" || e.key === " ") && sortTarget(e) && !e.target.closest(".amasq-mv,.amasq-cat")) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  // Mouse dragging (on touch screens dragging scrolls the page: use the arrows)
  window.addEventListener("pointerdown", (e) => {
    const col = sortTarget(e);
    if (!col) return;
    e.stopPropagation();
    if (e.button !== 0 || e.pointerType === "touch" || e.target.closest(".amasq-mv,.amasq-cat")) return;
    grab = { col, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, on: false, drop: null };
  }, true);
  window.addEventListener("pointermove", (e) => {
    if (!grab) return;
    if (!(e.buttons & 1)) { dropGrab(); return; } // button released outside the window
    grab.x = e.clientX;
    grab.y = e.clientY;
    if (!grab.on) {
      if (Math.hypot(grab.x - grab.sx, grab.y - grab.sy) < 5) return;
      const hit = locate(grab.col);
      if (!hit) { grab = null; return; }
      grab.on = true;
      grab.id = hit.c.id;
      grab.col.setAttribute("data-amasq-grab", "1");
      document.documentElement.classList.add("amasq-grabbing");
      grab.chip = el("div", { id: "amasq-chip", textContent: hit.c.name });
      grab.mark = el("div", { id: "amasq-mark" });
      document.body.append(grab.chip, grab.mark);
      autoScroll();
    }
    aim();
  }, true);
  window.addEventListener("pointerup", () => {
    if (!grab) return;
    if (grab.on) aim();
    const g = grab, hit = g.on && g.drop && locate(g.col);
    dropGrab();
    if (hit) moveModule(hit.s, g.id, g.drop.id, g.drop.after);
  }, true);
  window.addEventListener("pointercancel", () => dropGrab(), true);
  window.addEventListener("blur", () => dropGrab());

  function dropGrab() {
    if (!grab) return;
    if (grab.on) {
      grab.chip.remove();
      grab.mark.remove();
      grab.col.removeAttribute("data-amasq-grab");
      document.documentElement.classList.remove("amasq-grabbing");
    }
    grab = null;
  }

  // Finds where the card would go and places the marker
  function aim() {
    grab.chip.style.transform = "translate(" + (grab.x + 14) + "px," + (grab.y + 14) + "px)";
    grab.drop = null;
    const hit = locate(grab.col);
    const zone = hit && hit.s.grid.getBoundingClientRect();
    const far = 60;
    if (zone && grab.x > zone.left - far && grab.x < zone.right + far && grab.y > zone.top - far && grab.y < zone.bottom + far) {
      const boxes = hit.s.cols.filter(isShown).map((c) => ({ id: c.id, r: c.col.getBoundingClientRect() }));
      const oneColumn = boxes.every((b) => Math.abs(b.r.left - boxes[0].r.left) < 2) && zone.width < boxes[0].r.width * 1.5;
      let best = null, dist = Infinity;
      for (const b of boxes) {
        const dx = Math.max(b.r.left - grab.x, 0, grab.x - b.r.right), dy = Math.max(b.r.top - grab.y, 0, grab.y - b.r.bottom);
        const d = dx * dx + dy * dy * 4; // prefer staying on the same row
        if (d < dist) { dist = d; best = b; }
      }
      const { r } = best;
      const after = oneColumn ? grab.y > r.top + r.height / 2 : grab.x > r.left + r.width / 2;
      const i = boxes.indexOf(best), me = boxes.findIndex((b) => b.id === grab.id);
      const same = i === me || (after && i === me - 1) || (!after && i === me + 1);
      if (!same) {
        grab.drop = { id: best.id, after };
        const m = grab.mark.style;
        if (oneColumn) { m.left = r.left + "px"; m.width = r.width + "px"; m.top = (after ? r.bottom + 6 : r.top - 10) + "px"; m.height = "4px"; }
        else { m.left = (after ? r.right + 6 : r.left - 10) + "px"; m.width = "4px"; m.top = r.top + "px"; m.height = r.height + "px"; }
      }
    }
    grab.mark.style.display = grab.drop ? "block" : "none";
  }

  // Near the top or bottom of the window, the page scrolls
  function autoScroll() {
    let box = grab.col.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    box = box || document.scrollingElement;
    const g = grab;
    const step = () => {
      if (grab !== g) return;
      const edge = 80, low = window.innerHeight - g.y;
      const v = g.y < edge ? g.y - edge : low < edge ? edge - low : 0;
      if (v) { const was = box.scrollTop; box.scrollTop += v / 5; if (box.scrollTop !== was) aim(); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let timer = 0;
  const scheduleScan = () => { if (!timer) timer = setTimeout(() => { timer = 0; scan(); }, 40); };

  // ---------- Actions in the "•••" menu of a card ----------
  // Alchemy draws its menu elsewhere in the page, but React ties it to its card: climb up to the column.
  const MENU = '[data-id="context-menu"]';
  const I_INFO = "<svg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><circle cx='12' cy='12' r='10'/><path d='M12 11v5.500M12 7.500h.01'/></svg>";
  const small = (svg) => svg.replace("width='16' height='16'", "width='14' height='14' aria-hidden='true'");

  function cardOfMenu(list) {
    for (let f = fiberOf(list), n = 0; f && n < 400; f = f.return, n++) {
      const node = f.stateNode;
      if (!(node instanceof HTMLElement) || node === list) continue;
      if (node.matches(MENU)) return null; // submenu
      if (node.matches(COLUMN)) return node.isConnected && !inModal(node) ? node : null;
    }
    return null;
  }
  // Actions offered for a card: { text, icon, run }
  function tileActions(col, ent, done) {
    if (inHome(col)) return homeActions(col, ent, done);
    const hidden = Object.hasOwn(items, ent.key), list = [];
    if (ent.key.startsWith("module:") && ent.data && pageUniverseId()) list.push({ info: true, text: tx("tile.info"), icon: I_INFO, run: () => { done(); openSheet(ent.data, col.querySelector(".amasq-btn,.amasq-wing button"), universeArt(col, ent)); } });
    list.push({ text: tx((hidden ? "unhide." : "hide.") + ent.key.split(":")[0]), icon: small(hidden ? EYE : EYE_OFF), run: () => {
      done();
      const now = entityOf(col);
      if (now && now.key === ent.key) toggle(ent, col); // the card has not changed in the meantime
    } });
    return list;
  }
  function homeActions(col, ent, done) {
    const pinned = lib.home.pins.includes(ent.key), off = Object.hasOwn(lib.home.hide, ent.key), inLibrary = Object.hasOwn(items, ent.key);
    const act = (text, icon, change, said) => ({ text, icon: small(icon), run: () => {
      done();
      const now = pageEntity(col);
      if (!now || now.key !== ent.key) return; // the card has changed in the meantime
      change();
      save();
      say(tx(said, { name: ent.name }));
    } });
    const others = () => lib.home.pins.filter((k) => k !== ent.key); // read when clicked: other cards may have been pinned since
    const pin = pinned ? act(tx("home.unpin"), PIN_OFF, () => { lib.home.pins = others(); }, "say.unpinned") : act(tx("home.pin"), PIN, () => { lib.home.pins = [...others(), ent.key]; }, "say.pinned");
    if (inLibrary) return [act(tx("unhide." + ent.key.split(":")[0]), EYE, () => { delete items[ent.key]; delete lib.home.hide[ent.key]; }, "say.shown")];
    if (off) return [act(tx("home.unhide"), EYE, () => { delete lib.home.hide[ent.key]; }, "say.shown")];
    return [pin, act(tx("home.hide"), EYE_OFF, () => { lib.home.hide[ent.key] = { name: (ent.data && ent.data.name) || "" }; lib.home.pins = others(); }, "say.hidden")];
  }
  const clicked = (run) => (e) => { e.preventDefault(); e.stopPropagation(); run(); };
  function tileRows(col, ent, done) {
    return tileActions(col, ent, done).map((r) => el("button", { type: "button", className: "amasq-act", "aria-label": tx("tile.of", { action: r.text, name: ent.name }), onclick: clicked(r.run) }, el("i", { innerHTML: r.icon }), el("span", { textContent: r.text })));
  }

  // --- Pill shown when hovering "•••": our buttons on its left, in the same container, without touching React's nodes
  function dressDots(col, ent) {
    const host = ent && !sorting ? [...col.querySelectorAll(DOTS)].find((n) => n.closest(COLUMN) === col && [...n.children].some((c) => !c.matches(".amasq-wing"))) : null;
    let wing = host && host.querySelector(":scope>.amasq-wing");
    for (const old of col.querySelectorAll(".amasq-wing")) if (old !== wing) old.remove();
    if (!host) return;
    const list = tileActions(col, ent, () => {}), sig = ent.key + "|" + list.map((r) => r.text) + "|" + ent.name;
    if (wing && wing.dataset.sig === sig) return;
    const fresh = el("div", { className: "amasq-wing" }, ...list.map((r) => el("button", { type: "button", tip: r.text, "aria-label": tx("tile.of", { action: r.text, name: ent.name }), onclick: clicked(r.run), innerHTML: r.icon })));
    fresh.dataset.sig = sig;
    // The mouse rests on the "i": the description starts loading, so that the sheet opens complete
    if (list[0].info) {
      let wait = 0;
      const info = fresh.firstElementChild, id = ent.data._id;
      info.addEventListener("pointerenter", () => { clearTimeout(wait); wait = setTimeout(() => { if (info.isConnected) readSheet(id).catch(() => {}); }, 120); });
      info.addEventListener("pointerleave", () => clearTimeout(wait));
    }
    // Neither the card nor the menu should think they were clicked
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "touchstart", "touchend", "keydown", "keyup"]) fresh.addEventListener(type, (e) => { if (e.key !== "Escape") e.stopPropagation(); }, { passive: true });
    if (wing) wing.replaceWith(fresh); else host.append(fresh);
    if (host.matches(":hover")) measureDots(host);
  }
  // Same place, height and radius as "•••"; a narrow card only keeps the eye, or nothing
  function measureDots(host) {
    const wing = host.querySelector(":scope>.amasq-wing"), col = host.closest(COLUMN);
    let dots = host.firstElementChild;
    if (!wing || !col || !dots || dots === wing) return;
    // The visible button is inside one or two plain wrappers (one more on character cards)
    const plain = (n) => { const c = getComputedStyle(n); return c.borderTopLeftRadius === "0px" && /^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor); };
    for (let n = dots, i = 0; n && i < 5; n = n.firstElementChild, i++) if (!plain(n)) { dots = n; break; }
    const h = host.getBoundingClientRect(), d = dots.getBoundingClientRect();
    if (!d.width || !d.height) return;
    const px = (n) => Math.round(n * 10) / 10 + "px", set = (k, v) => { if (wing.style.getPropertyValue(k) !== v) wing.style.setProperty(k, v); };
    set("--w", px(d.width));
    set("top", px(d.top - h.top));
    set("right", px(h.right - d.right));
    set("height", px(d.height));
    set("--r", getComputedStyle(dots).borderTopLeftRadius || "8px");
    const room = d.right - col.getBoundingClientRect().left - 6 - d.width - 6;
    const fit = Math.floor(room / 30), n = wing.children.length;
    setAttr(wing, "data-tight", fit >= n ? null : fit >= 1 ? "1" : "0");
  }
  for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (e) => {
    const host = e.target instanceof Element && e.target.closest(DOTS);
    if (host) measureDots(host);
  }, true);

  // --- Rows added to Alchemy's menu, right before "Delete" if there is one, otherwise at the end
  const isRow = (n) => !!n && (n.matches('[data-id="menu-item"]') || !!n.querySelector('[data-id="menu-item"]'));
  const isLine = (n) => !!n && !isRow(n) && !n.matches(".amasq-extra") && !n.textContent;
  // Recognized by its React properties, never by its text, which may be translated
  function isDanger(n) {
    const row = n.matches('[data-id="menu-item"]') ? n : n.querySelector('[data-id="menu-item"]');
    for (let f = row && fiberOf(row), i = 0; f && i < 4; f = f.return, i++) {
      const p = f.memoizedProps;
      if (p && p["data-id"] === "menu-item" && p.color === "destructive") return true;
    }
    return false;
  }
  // A row built like Alchemy's own rows: same classes, same colors, same alignment
  function menuRow(model, r, ent) {
    const label = model && model.querySelector(':scope>[data-id="menu-item-label"]');
    const icon = label && label.previousElementSibling, svg = icon && icon.querySelector("svg,img");
    const go = clicked(r.run);
    if (!svg) return null;
    const copy = (from, node) => { node.className = (typeof from.className === "string" ? from.className : ""); if (from.getAttribute("style")) node.setAttribute("style", from.getAttribute("style")); return node; };
    const own = copy(icon, el("div", { "aria-hidden": "true", innerHTML: r.icon })), text = copy(label, el("div", { textContent: r.text }));
    text.setAttribute("data-id", "menu-item-label");
    const cs = getComputedStyle(svg), draw = own.firstElementChild;
    if (parseFloat(cs.width) > 4) { draw.setAttribute("width", parseFloat(cs.width)); draw.setAttribute("height", parseFloat(cs.width)); }
    const row = copy(model, el("div", { role: "menuitem", tabIndex: 0, "aria-label": tx("tile.of", { action: r.text, name: ent.name }), onclick: go }, own, text));
    row.classList.add("amasq-act", "amasq-same");
    row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
    return row;
  }
  function dressMenus() {
    const on = (onSupportedPage() || !!homeGrid) && !sorting;
    for (const list of document.querySelectorAll(MENU)) {
      let extra = list.querySelector(":scope > .amasq-extra");
      const col = on ? cardOfMenu(list) : null, ent = col && pageEntity(col);
      if (!ent) { if (extra) extra.remove(); continue; }
      const theirs = [...list.children].filter((n) => n !== extra), rows = theirs.filter(isRow);
      // "Delete": the last red rows, with the line before them
      let before = null;
      for (let i = rows.length - 1, seen = false; i >= 0; i--) {
        if (isDanger(rows[i])) { before = rows[i]; seen = true; } else if (seen) break;
      }
      let ownLine = false; // do we need a line of our own before "Delete"?
      if (before) {
        const p = theirs[theirs.indexOf(before) - 1];
        if (isLine(p)) before = p; else ownLine = true;
      }
      const first = before && theirs.indexOf(before) === 0;
      const sig = ent.key + (isHidden(ent.key) ? "+" : "-") + (inHome(col) && lib.home.pins.includes(ent.key) ? "p" : "") + ent.name + (ownLine ? "|t" : "") + (first ? "|d" : "");
      if (!extra || extra.dataset.sig !== sig) {
        const done = () => { // Alchemy closes its menu on any press outside
          for (const type of ["mousedown", "mouseup"]) document.body.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
        };
        const line = () => {
          const model = theirs.find(isLine);
          if (!model) return el("hr", {});
          const n = el("div", { className: typeof model.className === "string" ? model.className : "" });
          return n;
        };
        const model = rows.map((n) => (n.matches('[data-id="menu-item"]') ? n : n.querySelector('[data-id="menu-item"]'))).find((n) => !isDanger(n) && getComputedStyle(n).cursor !== "not-allowed" && n.querySelector("svg,img"));
        const same = tileActions(col, ent, done).map((r) => menuRow(model, r, ent));
        const fresh = el("div", { className: "amasq-extra" }, first ? "" : line(), ...(same.every(Boolean) ? same : tileRows(col, ent, done)), ownLine ? line() : "");
        fresh.dataset.sig = sig;
        const label = list.querySelector('[data-id="menu-item-label"]');
        if (label) fresh.style.fontFamily = getComputedStyle(label).fontFamily;
        if (extra) extra.replaceWith(fresh);
        else { list.insertBefore(fresh, before); requestAnimationFrame(() => window.dispatchEvent(new Event("resize"))); } // the menu has grown: let it reposition itself
        extra = fresh;
      }
      // Only our block moves, never a React row
      if (extra.nextElementSibling !== before) list.insertBefore(extra, before);
    }
  }

  // Fallback: a card without an Alchemy menu gets a "•••" button of ours, with the same rows
  let tile = null; // { node, button }
  function closeTile(refocus) {
    if (!tile) return;
    const { node, button } = tile;
    tile = null;
    node.remove();
    setAttr(button, "aria-expanded", "false");
    if (refocus && button.isConnected) button.focus({ preventScroll: true });
  }
  // Golden pin of a card kept at the start of "Jump Back In": one click removes it
  function makePin() {
    const b = el("button", { type: "button", className: "amasq-pin", innerHTML: PIN_OFF });
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "dblclick", "keydown", "keyup"]) b.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ent = pageEntity(b.parentElement);
      if (!ent) return;
      lib.home.pins = lib.home.pins.filter((k) => k !== ent.key);
      save();
      say(tx("say.unpinned", { name: ent.name }));
    });
    return b;
  }
  function makeCardButton() {
    const b = el("button", { type: "button", className: "amasq-btn", "aria-haspopup": "menu", "aria-expanded": "false", innerHTML: "<svg width='16' height='16' viewBox='0 0 24 24' fill='currentColor' aria-hidden='true'><circle cx='5' cy='12' r='2'/><circle cx='12' cy='12' r='2'/><circle cx='19' cy='12' r='2'/></svg>" });
    for (const type of ["pointerdown", "mousedown", "touchstart"]) b.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const was = tile && tile.button === b, col = b.parentElement, ent = entityOf(col);
      closeTile();
      if (was || !ent) return;
      const node = el("div", { className: "amasq-tile" }, ...tileRows(col, ent, () => closeTile()));
      node.addEventListener("click", (x) => x.stopPropagation());
      document.body.appendChild(node);
      const r = b.getBoundingClientRect();
      node.style.left = Math.max(8, Math.min(r.right - node.offsetWidth, innerWidth - node.offsetWidth - 8)) + "px";
      node.style.top = Math.min(r.bottom + 6, innerHeight - node.offsetHeight - 8) + "px";
      tile = { node, button: b };
      setAttr(b, "aria-expanded", "true");
      node.firstElementChild.focus({ preventScroll: true });
    });
    return b;
  }
  window.addEventListener("pointerdown", (e) => { if (tile && !tile.node.contains(e.target) && !tile.button.contains(e.target)) closeTile(); }, true);
  window.addEventListener("scroll", () => closeTile(), true);
  window.addEventListener("keydown", (e) => { if (tile && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); closeTile(true); } }, true);

  // ---------- Module information sheet ----------
  const MODULE_TYPES = labels(Object.fromEntries(["core-rules", "quickstart", "supplement", "adventure", "setting", "map", "scene", "music", "ambience", "motion", "token"].map((k) => [k, "module." + k])));
  const readable = (key) => String(key).replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());

  function dateOf(v) {
    let n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : typeof v === "string" ? Date.parse(v) : NaN;
    if (!Number.isFinite(n) || n <= 0) return null;
    if (n < 1e11) n *= 1000; // in seconds
    const d = new Date(n);
    return Number.isNaN(d.getTime()) ? null : { full: d.toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" }), month: d.toLocaleDateString(locale(), { month: "long", year: "numeric" }) };
  }

  // --- Reading the description, through the connection Alchemy has already opened. This script makes two queries, both read only: this one and the one of readLibrary().
  function apolloClient() {
    const ok = (v) => !!v && typeof v === "object" && typeof v.query === "function" && !!v.cache;
    for (const box of document.querySelectorAll("body,body>*")) {
      const key = Object.keys(box).find((k) => k.startsWith("__reactContainer$"));
      if (!key) continue;
      const top = box[key];
      const queue = [(top.stateNode && top.stateNode.current) || top];
      for (let i = 0; i < queue.length && i < 4000; i++) {
        const f = queue[i], p = f.memoizedProps;
        if (p && typeof p === "object") for (const v of [p.client, p.value, p.value && p.value.client]) if (ok(v)) return v;
        for (let c = f.child; c; c = c.sibling) queue.push(c);
      }
    }
    return null;
  }
  const gName = (value) => ({ kind: "Name", value });
  const gVar = { kind: "Variable", name: gName("marketplaceItemId") };
  const gField = (name, args, sub) => ({ kind: "Field", name: gName(name), arguments: args || [], directives: [], ...(sub ? { selectionSet: { kind: "SelectionSet", selections: sub } } : {}) });
  const DESCRIPTION_QUERY = {
    kind: "Document",
    definitions: [{
      kind: "OperationDefinition", operation: "query", name: gName("GetMarketplaceItem"), directives: [],
      variableDefinitions: [{ kind: "VariableDefinition", variable: gVar, type: { kind: "NonNullType", type: { kind: "NamedType", name: gName("String") } }, directives: [] }],
      selectionSet: { kind: "SelectionSet", selections: [
        gField("marketplaceItem", [{ kind: "Argument", name: gName("marketplaceItemId"), value: gVar }], ["_id", "description", "logline", "contentWarnings"].map((n) => gField(n)).concat(gField("screenshots", [], [gField("uri"), gField("description")])))
      ] }
    }]
  };
  // The ids of your games and universes, in one question: { game: Set, universe: Set }
  const ids = () => [gField("_id")];
  const LIBRARY_QUERY = {
    kind: "Document",
    definitions: [{ kind: "OperationDefinition", operation: "query", name: gName("LibraryIds"), directives: [], variableDefinitions: [], selectionSet: { kind: "SelectionSet", selections: [
      gField("myGames", [], [gField("library", [], ids())]), gField("universes", [], [gField("universes", [], ids())])
    ] } }]
  };
  async function readLibrary() {
    const client = apolloClient();
    if (!client) throw new Error("client");
    let timer = 0;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("late")), 15000); });
    try {
      const r = await Promise.race([client.query({ query: LIBRARY_QUERY, fetchPolicy: "no-cache" }), late]);
      const set = (list) => new Set((Array.isArray(list) ? list : []).map((x) => x && x._id).filter(isId));
      const d = r && !r.error && !(r.errors && r.errors.length) && r.data;
      if (!d) throw new Error("answer");
      return { game: set(d.myGames && d.myGames.library), universe: set(d.universes && d.universes.universes) };
    } finally { clearTimeout(timer); }
  }

  const sheets = new Map(); // moduleId -> promise; in memory only, forgotten if the query fails
  function readSheet(id) {
    if (sheets.has(id)) return sheets.get(id);
    const job = (async () => {
      const client = apolloClient();
      if (!client) throw new Error("client");
      let timer = 0;
      const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error("late")), 15000); });
      try {
        const r = await Promise.race([client.query({ query: DESCRIPTION_QUERY, variables: { marketplaceItemId: id }, fetchPolicy: "no-cache" }), late]);
        const item = r && r.data && r.data.marketplaceItem;
        if (!item) throw new Error("answer");
        return item;
      } finally { clearTimeout(timer); }
    })();
    sheets.set(id, job);
    job.catch(() => sheets.delete(id));
    return job;
  }

  // --- Markdown written by third parties: only createElement and text, HTML is never interpreted
  function safeLink(url) {
    try { const u = new URL(url); return u.protocol === "https:" ? u.href : null; } catch (_) { return null; }
  }
  const INLINE = /\\([\\`*_{}[\]()#+.!~>-])|\[([^\[\]]*)\]\(\s*<?([^\s()<>]*(?:\([^\s()]*\)[^\s()<>]*)*)>?(?:\s+"[^"]*")?\s*\)|\*\*([^\n]+?)\*\*|(?<!\w)__([^\n]+?)__(?!\w)|\*([^\s*][^*\n]*?)\*|(?<!\w)_([^\s_][^\n]*?)_(?!\w)|`([^`\n]+)`/;
  function inline(text, box, depth = 0) {
    let rest = text;
    for (let n = 0; rest && n < 2000; n++) {
      const m = depth < 5 ? INLINE.exec(rest) : null;
      if (!m) break;
      if (m.index) box.append(rest.slice(0, m.index));
      rest = rest.slice(m.index + m[0].length);
      if (m[1]) box.append(m[1]);
      else if (m[2] !== undefined) {
        const href = safeLink(m[3]);
        const node = href ? el("a", { href, target: "_blank", rel: "noopener noreferrer" }) : el("span", {});
        inline(m[2], node, depth + 1);
        if (node.textContent.trim()) box.append(node);
      } else if (m[8]) box.append(el("code", { textContent: m[8] }));
      else { const node = el(m[4] || m[5] ? "strong" : "em", {}); inline(m[4] || m[5] || m[6] || m[7], node, depth + 1); box.append(node); }
    }
    if (rest) box.append(rest);
  }
  const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", "#39": "'", apos: "'", nbsp: " " };
  function cleanMarkdown(raw) {
    return String(raw || "").slice(0, 60000).replace(/\r\n?/g, "\n")
      .replace(/<br\s*\/?>|<\/p>/gi, "\n")
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<\/?[a-z][^<>]*>/gi, "")
      .replace(/!\[[^\]\n]*\]\([^)\n]*\)|!\[[^\]\n]*\]\[[^\]\n]*\]/g, "")
      .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, k) => ENTITIES[k]);
  }
  function markdown(raw) {
    const out = document.createDocumentFragment();
    let para = [], list = null;
    const flush = () => {
      if (para.length) {
        const p = el("p", {});
        para.forEach((l, i) => { if (i) p.append(el("br", {})); inline(l, p); });
        if (p.textContent.trim()) out.append(p);
      }
      para = [];
      list = null;
    };
    for (const line of cleanMarkdown(raw).split("\n")) {
      const text = line.trim();
      let m;
      if (!text) { const keep = list; flush(); list = keep; continue; }
      if ((m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(text))) { flush(); const h = el(m[1].length < 3 ? "h3" : "h4", {}); inline(m[2], h); out.append(h); continue; }
      if (/^([-*_])(\s*\1){2,}$/.test(text)) { flush(); out.append(el("hr", {})); continue; }
      if ((m = /^(?:([-*+•])|(\d{1,4})[.)])\s+(.+)$/.exec(text))) {
        const tag = m[1] ? "ul" : "ol";
        if (!list || para.length || list.localName !== tag) { flush(); list = el(tag, {}); if (m[2] && m[2] !== "1") list.start = Number(m[2]); out.append(list); }
        const li = el("li", {});
        inline(m[3], li);
        list.append(li);
        continue;
      }
      if (list) { if (/^\s/.test(line) && list.lastChild) { list.lastChild.append(" "); inline(text, list.lastChild); continue; } list = null; }
      para.push(text.replace(/^>\s?/, ""));
    }
    flush();
    return out;
  }

  // --- Images of the sheet: only those hosted by Alchemy
  function pictureUrl(uri, width) {
    let u;
    try { u = new URL(uri); } catch (_) { return null; }
    if (u.protocol !== "https:" || !/^(cdn|img)\.alchemyrpg\.com$/.test(u.hostname) || !/\.(jpe?g|png|webp|gif|avif)$/i.test(u.pathname)) return null;
    // Same resizing service as Alchemy: no need to load the full-size image
    return u.hostname === "cdn.alchemyrpg.com" ? "https://img.alchemyrpg.com/" + width + "x0/filters:no_upscale()" + u.pathname : u.href;
  }
  // Animated background of the Enhanced editions
  function videoUrl(uri) {
    let u;
    try { u = new URL(uri); } catch (_) { return null; }
    return u.protocol === "https:" && /^(cdn|img)\.alchemyrpg\.com$/.test(u.hostname) && /\.(webm|mp4|m4v)$/i.test(u.pathname) ? u.href : null;
  }
  // Background of the module's universe, read from the page data
  function universeArt(col, ent) {
    const id = parentOf(col, ent).id;
    for (let f = fiberOf(col), n = 0; f && n < 200; f = f.return, n++) {
      const u = f.memoizedProps && f.memoizedProps.universe;
      if (u && typeof u === "object" && u._id === id && typeof u.backgroundImageUri === "string") return u.backgroundImageUri;
    }
    return "";
  }
  function accentOf(m) {
    const ok = (c) => typeof c === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.trim());
    const page = getComputedStyle(document.documentElement).getPropertyValue("--theme-color-accent");
    return [m.theme && m.theme.accentColor, page].find(ok)?.trim() || "#E9B057";
  }

  // --- Counters, laid out like the marketplace; the icons were drawn for this script
  const SOLID = (d) => "<svg width='20' height='20' viewBox='0 0 24 24' fill='currentColor' fill-rule='evenodd' aria-hidden='true'>" + d + "</svg>";
  const COUNT_ICONS = {
    article: SOLID("<path d='M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 8v5h6V8zM13.5 8v1.8H19V8zM13.5 11.2V13H19v-1.8zM5 15.2V17h14v-1.8z'/>"),
    character: SOLID("<circle cx='12' cy='7' r='5'/><path d='M2.5 22a9.5 8.5 0 0 1 19 0z'/>"),
    premade: SOLID("<path d='M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM12 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5.6 18a8 8 0 0 1 12.8 0 9 9 0 0 1-12.8 0z'/>"),
    handout: SOLID("<path d='M2 6l6-3v15l-6 3zM9.3 3l5.4 3v15l-5.4-3zM16 6l6-3v15l-6 3z'/>"),
    item: SOLID("<path d='M3 2l4 1 13 14 1.500 4.500L17 20 4 7zM21 2l1 1-1.500 4.500-4 4-3-3 4-4zM8.500 13.500l3 3L7 21l-4 1 1-4z'/>"),
    feature: SOLID("<path d='M12 1l4.500 4.500L12 10 7.500 5.500zM5.500 7.500L10 12l-4.500 4.500L1 12zM18.500 7.500L23 12l-4.500 4.500L14 12zM12 14l4.500 4.500L12 23l-4.500-4.500z'/>"),
    action: SOLID("<path d='M14 1L4 14h6l-1 9L20 9h-7z'/>"),
    spell: SOLID("<path d='M12 1l2.600 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600z'/>"),
    card: SOLID("<path d='M9 2h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM3 6h2v13a2 2 0 0 0 2 2h9v1a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2z'/>"),
    scene: SOLID("<path d='M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM9.500 7l8 5-8 5z'/>"),
    asset: SOLID("<path d='M4 3h16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7.500 6.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM4 18h16l-5.500-8-4 5.500-2.500-2.500z'/>"),
    other: SOLID("<circle cx='12' cy='12' r='9'/>")
  };
  const COUNTS = ["article", "character", "premade", "handout", "item", "feature", "action", "spell", "card", "scene", "asset"];
  function countsBlock(m) {
    const n = new Map();
    for (const r of Array.isArray(m.resources) ? m.resources : []) {
      const x = /^arn:([\w-]+):/.exec(r);
      if (x) n.set(x[1], (n.get(x[1]) || 0) + 1);
    }
    if (!n.size) return null;
    // Like the marketplace: actions or spells depending on the module, cards only if there are any
    const cells = COUNTS.filter((k) => n.has(k) || !(k === "spell" || k === "card" || (k === "action" && n.has("spell")))).map((k) => [k, n.get(k) || 0, tx("res." + k, { n: n.get(k) || 2 })]);
    for (const [k, c] of n) if (!COUNTS.includes(k)) cells.push(["other", c, readable(k)]);
    const kept = [];
    for (let i = 0; i < cells.length; i += 5) { const row = cells.slice(i, i + 5); if (row.some((c) => c[1])) kept.push(...row); }
    return el("section", {}, el("h3", { className: "amasq-head", textContent: tx("sheet.content") }),
      el("div", { className: "amasq-counts" }, el("ul", { "aria-label": tx("sheet.content") }, ...kept.map(([k, c, label]) => el("li", {}, el("i", { innerHTML: COUNT_ICONS[k] }), el("b", { textContent: c ? number(c) : "--" }), el("span", { textContent: label }))))));
  }

  // --- Screenshots: thumbnails, a click enlarges them inside the sheet
  function shotsBlock(list) {
    const shots = (Array.isArray(list) ? list : []).map((s) => ({ small: pictureUrl(s && s.uri, 240), big: pictureUrl(s && s.uri, 1120), text: String((s && s.description) || "").slice(0, 300) })).filter((s) => s.small).slice(0, 5);
    if (!shots.length) return null;
    const large = el("button", { type: "button", className: "amasq-large", hidden: true, tip: tx("sheet.reduce"), "aria-label": tx("sheet.reduceName"), onclick: () => show(-1) }, el("img", { alt: "" }));
    const row = el("div", { className: "amasq-shots" });
    let at = -1;
    const show = (i) => {
      at = i === at ? -1 : i;
      large.hidden = at < 0;
      if (at >= 0) { large.firstChild.src = shots[at].big; large.firstChild.alt = shots[at].text; }
      [...row.children].forEach((b, j) => setAttr(b, "aria-pressed", j === at ? "true" : "false"));
    };
    shots.forEach((s, i) => {
      const img = el("img", { alt: s.text, loading: "lazy", decoding: "async" });
      const b = el("button", { type: "button", tip: s.text || tx("sheet.enlarge"), "aria-label": tx(s.text ? "sheet.enlargeText" : "sheet.enlargeN", { n: i + 1, text: s.text }), "aria-pressed": "false", onclick: () => show(i) }, img);
      img.addEventListener("error", () => { b.hidden = true; });
      img.src = s.small;
      row.append(b);
    });
    return el("section", { className: "amasq-captures" }, row, large);
  }

  // --- Panel
  let sheet = null; // { id, node, back }
  function openSheet(m, back, art) {
    closeSheet(false);
    closeMenu();
    const maker = [].concat(m.creator || []).map((c) => c && c.name).filter((n) => typeof n === "string" && n).join(", ");
    const type = typeof m.type === "string" && m.type ? (Object.hasOwn(MODULE_TYPES, m.type) ? MODULE_TYPES[m.type] : readable(m.type)) : "";
    const chip = (label, title) => { const n = el("li", { textContent: label }); if (title) setSaid(n, TIP, title); return n; };
    const dated = (key, v) => { const d = dateOf(v); return d ? [chip(tx(key, { date: d.month }), d.full)] : []; };
    const chips = [...(type ? [chip(type)] : []), ...dated("sheet.released", m.releaseDate), ...dated("sheet.obtained", m.transaction && m.transaction.purchaseDate)];
    // Banner: background of the module, then of the universe, then a plain gradient. Never the images that already contain the title
    const picture = el("div", { className: "amasq-back" });
    const queue = [m.backgroundImageUri, m.universeBackgroundImageUri, art];
    const nextPicture = () => {
      while (queue.length) {
        const uri = queue.shift(), film = videoUrl(uri), url = film || pictureUrl(uri, 1120);
        if (!url) continue;
        const n = document.createElement(film ? "video" : "img");
        n.className = "amasq-pic";
        n.addEventListener("error", nextPicture, { once: true });
        if (film) {
          n.muted = n.defaultMuted = n.loop = n.playsInline = true;
          n.disablePictureInPicture = true;
          n.setAttribute("aria-hidden", "true");
          n.preload = "auto";
          n.autoplay = !matchMedia("(prefers-reduced-motion: reduce)").matches; // otherwise the first frame, still
        } else n.alt = "";
        if (film) requestAnimationFrame(() => setTimeout(() => { if (sheet && sheet.node.contains(n)) n.src = url; })); // the sheet first, the video afterwards
        else { n.decoding = "async"; n.src = url; }
        picture.replaceChildren(n);
        return;
      }
      picture.replaceChildren();
    };
    const top = el("div", { className: "amasq-banner" }, picture,
      el("div", { className: "amasq-names" }, el("h2", { id: "amasq-title", textContent: m.name || tx("unnamed") }), maker ? el("p", { textContent: maker }) : ""));
    const text = el("div", { className: "amasq-text amasq-wait", "aria-live": "polite" }, el("p", { className: "amasq-soft", textContent: tx("sheet.loading") }));
    const hookSpot = el("div", { className: "amasq-text" }), shotsSpot = el("div", {}), careSpot = el("div", {});
    const body = el("div", { className: "amasq-scroll", tabIndex: 0 }, top,
      el("div", { className: "amasq-in" }, chips.length ? el("ul", { className: "amasq-chips" }, ...chips) : "", hookSpot, shotsSpot, text, countsBlock(m) || "", careSpot));
    const bar = el("div", { className: "amasq-bar", "aria-hidden": "true", textContent: m.name || tx("unnamed") });
    const close = el("button", { type: "button", className: "amasq-x", innerHTML: "<svg viewBox='0 0 24 24' fill='none' stroke-width='2' stroke-linecap='round' aria-hidden='true'><circle cx='12' cy='12' r='10' fill='currentColor'/><path d='M9 9l6 6M15 9l-6 6' stroke='#16181d'/></svg>", "aria-label": tx("sheet.close"), onclick: () => closeSheet(true) });
    const box = el("div", { className: "amasq-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "amasq-title", tabIndex: -1 }, close, body, bar);
    const accent = accentOf(m);
    box.style.setProperty("--amasq-accent", accent);
    body.addEventListener("scroll", () => setAttr(box, "data-past", body.scrollTop > top.offsetHeight - 48 ? "1" : null), { passive: true });
    const node = el("div", { id: "amasq-sheet" }, box);
    node.addEventListener("click", (e) => { if (e.target === node) closeSheet(true); });
    for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend", "contextmenu"]) node.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    // The wheel only scrolls the sheet, never the page behind
    node.addEventListener("wheel", (e) => {
      e.stopPropagation();
      const s = e.target.closest(".amasq-scroll");
      if (!s || s.scrollHeight <= s.clientHeight) e.preventDefault();
    }, { passive: false });
    nextPicture();
    document.body.appendChild(node);
    const mine = (sheet = { id: m._id, node, back });
    close.focus({ preventScroll: true });
    readSheet(m._id).then((d) => {
      if (sheet !== mine) return; // closed, or another sheet is open
      text.classList.remove("amasq-wait");
      const flat = (t) => cleanMarkdown(t).normalize("NFD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      const hook = typeof d.logline === "string" ? d.logline.trim() : "";
      const shown = !!hook && !flat(d.description).includes(flat(hook));
      if (shown) { const p = el("p", { className: "amasq-hook" }); inline(cleanMarkdown(hook).replace(/\s+/g, " "), p); hookSpot.append(p); }
      const shots = shotsBlock(d.screenshots);
      if (shots) shotsSpot.append(shots);
      const words = markdown(d.description);
      if (words.textContent.trim()) text.replaceChildren(words);
      else text.replaceChildren(...(shown ? [] : [el("p", { className: "amasq-soft", textContent: tx("sheet.empty") })]));
      const care = [].concat(d.contentWarnings || []).filter((x) => typeof x === "string" && x.trim());
      if (care.length) careSpot.append(el("section", {}, el("h3", { className: "amasq-head", textContent: tx("sheet.care") }), el("p", { className: "amasq-care", textContent: care.join(", ") })));
    }).catch(() => {
      if (sheet !== mine) return;
      text.classList.remove("amasq-wait");
      text.replaceChildren(el("p", { className: "amasq-soft", textContent: tx("sheet.failed") }));
    });
  }
  function closeSheet(refocus) {
    if (!sheet) return;
    const { node, back } = sheet;
    sheet = null;
    for (const v of node.querySelectorAll("video")) { v.pause(); v.removeAttribute("src"); v.load(); } // nothing keeps loading or playing
    node.remove();
    if (refocus && back && back.isConnected) back.focus({ preventScroll: true });
  }
  window.addEventListener("keydown", (e) => {
    if (!sheet) return;
    e.stopImmediatePropagation(); // neither Alchemy nor the menus react behind the panel
    if (e.key === "Escape") {
      e.preventDefault();
      const large = sheet.node.querySelector(".amasq-large:not([hidden])");
      if (large) large.click(); else closeSheet(true); // the enlarged screenshot first
      return;
    }
    const body = sheet.node.querySelector(".amasq-scroll"), page = body.clientHeight * 0.9;
    const by = { ArrowDown: 50, ArrowUp: -50, PageDown: page, PageUp: -page, Home: -1e6, End: 1e6 }[e.key] || (e.key === " " && document.activeElement === body ? (e.shiftKey ? -page : page) : 0);
    if (by) { e.preventDefault(); body.scrollTop += by; return; }
    if (e.key !== "Tab") return;
    const all = [...sheet.node.querySelectorAll("button,a[href],.amasq-scroll")].filter((x) => x.getClientRects().length), i = all.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
  }, true);

  // Universe containing the card: { id, name }
  function parentOf(column, ent) {
    const d = ent.data || {};
    let id = [d.universeId, d.universe, d.universe && d.universe._id].find(isId) || "";
    let name = "";
    for (let f = fiberOf(column), n = 0; f && n < 80; f = f.return, n++) {
      const u = f.memoizedProps && f.memoizedProps.universe;
      if (!u || typeof u !== "object" || !isId(u._id)) continue;
      if (!id) id = u._id;
      if (u._id === id && typeof u.name === "string") name = u.name;
      break;
    }
    // Otherwise the address, once the page has settled (right after a change, the old cards are still there)
    if (!id && Date.now() - pathSince > 1500) id = pageUniverseId() || "";
    return { id, name };
  }

  function toggle(ent, column) {
    if (Object.hasOwn(items, ent.key)) {
      delete items[ent.key];
      save();
      say(tx("say.shown", { name: ent.name }));
    } else {
      const entry = { name: (ent.data && (ent.data.name || ent.data.title)) || "", parent: "" }; // never our "Untitled" placeholder, which may be translated
      if (!ent.key.startsWith("universe:")) {
        const u = parentOf(column, ent);
        entry.parent = u.name;
        const id = u.id || pageUniverseId();
        if (id) entry.parentId = id;
      }
      items[ent.key] = entry;
      save();
      say(tx("say.hidden", { name: ent.name }));
    }
  }

  // ---------- Arrows of a tightened carousel ----------
  // Alchemy measures its pages to scroll; once the cards are tightened, we scroll in its place.
  document.addEventListener("click", (e) => {
    const arrow = e.target.closest && e.target.closest('[data-id="animated-pressable"]');
    if (!arrow || arrow.closest('[data-id="paged-grid"]')) return;
    let box = arrow.parentElement, grid = null;
    for (let i = 0; box && i < 4 && !grid; i++, box = box.parentElement) grid = box.querySelector('[data-id="paged-grid"]');
    if (!grid || !grid.hasAttribute("data-amasq-flow")) return;
    const arrows = [...arrow.parentElement.querySelectorAll(':scope > [data-id="animated-pressable"]')];
    if (arrows.length !== 2) return;
    e.preventDefault();
    e.stopPropagation();
    const step = grid.clientWidth + (parseFloat(getComputedStyle(grid).columnGap) || 0);
    grid.scrollLeft += arrow === arrows[0] ? -step : step;
    setTimeout(() => window.dispatchEvent(new Event("resize")), 700);
  }, true);

  // ---------- Creating elements ----------
  function el(tag, props, ...children) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "onclick") n.addEventListener("click", v);
      else if (k === "tip") setSaid(n, TIP, v);
      else if (k in n) n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...children);
    return n;
  }

  // ---------- Toolbar: on the right of the first section title, foldable ----------
  const ICON = (d) => "<svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" + d + "</svg>";
  const I_DOWN = ICON("<path d='M6 9l6 6 6-6'/>").replace(/15'/g, "14'"), I_UP = ICON("<path d='M6 15l6-6 6 6'/>").replace(/15'/g, "14'");
  const I_MOVE = ICON("<path d='M8 4v16M8 4L4.5 7.5M8 4l3.5 3.5M16 20V4M16 20l-3.5-3.5M16 20l3.5-3.5'/>");
  const I_EYE = ICON("<path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx='12' cy='12' r='3'/><path d='M4 3l16 18'/>");
  const I_SHOW = I_EYE.replace("<path d='M4 3l16 18'/>", "");
  const CATS_ALL = labels({ "": "cat.all", game: "cat.game", media: "cat.media", supp: "cat.supp" });

  let unfolded = false; // always folded at startup and when entering a page
  let line = null, lineSig = "", spot = null;
  let pageGrids = [], pageUniverses = []; // filled by scan
  const hiddenOnPage = () => onHome() ? hiddenOnHome() : Object.entries(items).filter(([k, v]) => isOnPage(k, v));
  const hiddenOnHome = () => [
    ...Object.entries(lib.home.hide).filter(([k]) => !Object.hasOwn(items, k) && !gone.has(k)),
    ...[...hiddenHere].filter((k) => Object.hasOwn(items, k)).map((k) => [k, { name: items[k].name, inLibrary: true }])
  ];

  function setLib(change) {
    Object.assign(lib, change);
    save();
  }

  // Everything the toolbar shows: it is only redrawn when this changes
  function lineState() {
    const kind = onHome() ? "home" : onUniverses() ? "library" : onModulesTab() ? "modules" : listPage() ? "list" : "plain";
    const v = { kind, open: unfolded, sorting, hidden: hiddenOnPage().length, canSort: canSort(), failed: saveFailed, undo: !!steps.length, reset: sorting && hasOrder() };
    if (kind === "home") Object.assign(v, { cat: lib.home.cat, n: { ...homeCounts } });
    if (kind === "modules") v.sort = moduleSort();
    if (kind === "library") {
      const n = { "": pageUniverses.length, game: 0, supp: 0, media: 0 };
      for (const u of pageUniverses) n[catOf(u)]++;
      Object.assign(v, { sort: lib.sort, cat: lib.cat, n });
    }
    if (kind === "list") {
      const page = listPage(), n = { "": pageUniverses.length };
      for (const k of Object.keys(GROUPS[page.kind])) if (k) n[k] = 0;
      for (const d of pageUniverses) n[groupOf(page.kind, d)]++;
      Object.assign(v, { what: page.kind, sort: view().sort, cat: pageFilter(), n, pills: page.kind !== "game" || !!myId(), inUniverse: !!pageUniverseId() });
    }
    return v;
  }

  // Active sort and filter, shown in the folded toolbar (nothing for the original order or "All")
  function active(v) {
    const out = [];
    if (v.kind === "home" && v.cat) out.push(HOME_CATS[v.cat]);
    if (v.kind === "library") {
      if (v.cat) out.push(CATS_ALL[v.cat]);
      if (v.sort !== "alchemy") out.push(SORTS[v.sort]);
    }
    if (v.kind === "list") {
      if (v.cat) out.push(GROUPS[v.what][v.cat]);
      if (v.sort !== "alchemy") out.push(SORTS[v.sort]);
    }
    if (v.kind === "modules" && v.sort !== "alchemy") out.push(MODULE_SORTS[v.sort]);
    return out;
  }

  function lineItems(v) {
    // k: stable mark, to find the same button after a redraw
    const it = (k, label, onclick, o = {}) => {
      const b = el("button", { type: "button", className: "amasq-it", onclick });
      b.dataset.k = k;
      if (o.icon) b.insertAdjacentHTML("beforeend", o.icon);
      if (label) b.append(el("span", { textContent: label }));
      if (o.menu) { b.insertAdjacentHTML("beforeend", o.icon ? "" : I_DOWN); setAttr(b, "aria-haspopup", "menu"); setAttr(b, "aria-expanded", menu && menu.key === k ? "true" : "false"); }
      if (o.title) setSaid(b, TIP, o.title);
      if (o.name) setAttr(b, "aria-label", o.name);
      if ("on" in o) setAttr(b, "aria-pressed", o.on ? "true" : "false");
      if (o.lit) setAttr(b, "data-lit", "1");
      return b;
    };
    const sep = () => el("i", { className: "amasq-sep" });
    if (v.sorting) {
      const out = [el("span", { className: "amasq-note", textContent: tx("arrange.on"), tip: tx("arrange.how") }), sep()];
      const undo = it("undo", tx("arrange.undo"), undoStep, { title: tx("arrange.undoWhy") }), reset = it("reset-order", SORTS.alchemy, resetOrder, { title: tx("arrange.resetWhy") });
      undo.disabled = !v.undo;
      reset.disabled = !v.reset;
      out.push(undo, reset);
      out.push(it("done", tx("arrange.done"), stopSort, { lit: true, title: tx("arrange.doneWhy") }));
      return out;
    }
    const fold = () => { closeMenu(); unfolded = !unfolded; scan(); };
    if (!v.open) {
      const on = active(v), state = [...on, v.hidden ? tx("hidden.count", { n: v.hidden }) : tx("hidden.zero")].join(" · ");
      const idle = !on.length && !v.hidden; // nothing active: an invitation instead of the summary
      const b = it("fold", idle ? tx("line.organize") : on.join(" · ") + (on.length && v.hidden ? " ·" : ""), fold, { title: state, name: tx("line.open", { state }) });
      if (v.hidden) b.insertAdjacentHTML("beforeend", I_EYE);
      if (v.hidden) b.append(el("span", { textContent: number(v.hidden) }));
      b.insertAdjacentHTML("beforeend", I_DOWN);
      setAttr(b, "aria-expanded", "false");
      return [b];
    }
    const out = [];
    if (v.failed) out.push(el("span", { className: "amasq-note", textContent: tx("line.failed"), tip: tx("line.failedWhy") }));
    if (v.kind === "library") {
      out.push(it("sort", SORTS[v.sort], () => toggleMenu("sort"), { menu: true, title: tx("line.sortUniverses") }), sep());
      for (const [k, label] of Object.entries(CATS_ALL)) {
        out.push(it("cat-" + k, label, () => setLib({ cat: k }), { on: v.cat === k, title: tx("pill.title", { label: k ? label : tx("cat.allTypes"), count: tx("count.universe", { n: v.n[k] }) }) }));
      }
      out.push(sep());
    }
    if (v.kind === "home") {
      for (const [k, label] of Object.entries(HOME_CATS)) out.push(it("cat-" + k, label, () => { lib.home.cat = k; save(); }, { on: v.cat === k, title: tx("pill.title", { label, count: number(v.n[k]) }) }));
      out.push(sep());
    }
    if (v.kind === "list") {
      if (v.canSort || v.sort !== "alchemy") out.push(it("sort", SORTS[v.sort], () => toggleMenu("sort"), { menu: true, title: tx(v.what === "game" ? "line.sortGames" : "line.sortCharacters") }), sep());
      if (v.pills) {
        for (const [k, label] of Object.entries(GROUPS[v.what])) out.push(it("cat-" + k, label, () => { setView({ cat: k }); save(); }, { on: v.cat === k, title: tx("pill.title", { label, count: tx("count." + v.what, { n: v.n[k] }) }) }));
        out.push(sep());
      }
    }
    if (v.kind === "modules" && v.canSort) out.push(it("order", MODULE_SORTS[v.sort], () => toggleMenu("order"), { menu: true, title: tx("line.moduleOrder") }), sep());
    if (v.canSort) out.push(it("arrange", tx("arrange"), startSort, { icon: I_MOVE, title: tx("arrange." + (v.kind === "list" ? v.what : v.kind)) }));
    out.push(it("eye", v.hidden ? number(v.hidden) : "", () => toggleMenu("eye"), { icon: I_EYE, menu: true, title: tx("hidden.title"), name: tx("hidden.here", { n: v.hidden }) }));
    const up = it("fold", "", fold, { icon: I_UP, title: tx("line.close"), name: tx("line.closeName") });
    setAttr(up, "aria-expanded", "true");
    out.push(up);
    return out;
  }

  function renderLine() {
    spot = onSupportedPage() || homeGrid ? findSpot() : null;
    if (!spot) {
      closeMenu();
      if (line) { line.remove(); line = null; lineSig = ""; }
      markSection(null);
      return;
    }
    if (!line) {
      line = el("div", { id: "amasq-line", role: "group", "aria-label": tx("line.name") });
      // Alchemy should not react to what happens in the toolbar (folding the section, for example)
      for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend", "keydown", "keyup"]) line.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
    const v = lineState(), sig = JSON.stringify(v);
    if (sig !== lineSig) {
      lineSig = sig;
      const focus = line.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      line.replaceChildren(...lineItems(v));
      if (focus != null) { const b = itemOf(focus); if (b) b.focus({ preventScroll: true }); }
      if (menu) drawMenu();
    }
    putLine(spot);
    if (menu) placeMenu();
  }
  const itemOf = (k) => (line ? [...line.children].find((n) => n.dataset.k === k) : null);

  // ---------- Placing the toolbar (everything that depends on it is here) ----------
  const isDrawn = (n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); // b comes after a

  // Texts and controls placed before the first card of a section, whatever their tag
  function headerParts(sec, grid) {
    const out = [];
    const walk = (node) => { // returns true once the grid is reached
      for (const n of node.children) {
        if (n === grid) return true;
        if (n === line || n.matches(COLUMN + ',[data-id="grid"],[data-id="paged-grid"],svg,script,style')) continue;
        if ([...n.childNodes].some((t) => t.nodeType === 3 && t.data.trim())) out.push(n);
        if (walk(n)) return true;
      }
      return false;
    };
    walk(sec);
    return out;
  }

  // Title of a section: { mode, sec: section block, block: its child holding the title, title }
  function titleSpot(grid) {
    let sec = grid.parentElement;
    for (let i = 0; sec && sec !== document.body && i < 5; i++, sec = sec.parentElement) {
      const top = grid.getBoundingClientRect().top;
      let title = null, best = 0;
      for (const n of headerParts(sec, grid)) {
        const r = n.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom > top + 6 || top - r.bottom > 130) continue;
        const size = parseFloat(getComputedStyle(n).fontSize);
        // The largest text, otherwise the leftmost
        if (!title || size > best || (size === best && r.left < title.getBoundingClientRect().left)) { title = n; best = size; }
      }
      if (!title) continue;
      let block = title;
      while (block.parentElement !== sec) block = block.parentElement;
      return block.contains(grid) ? null : { mode: "title", sec, block, title, grid };
    }
    return null;
  }

  function findSpot() {
    const grids = pageGrids.filter((g) => g.isConnected);
    // The section holding the toolbar has just been folded: the toolbar stays next to its title
    const old = spot;
    if (old && old.mode === "title" && old.path === location.pathname && old.title.isConnected && old.sec.contains(old.block) && old.block.contains(old.title) && isDrawn(old.title) &&
      (!grids.length || follows(old.title, grids[0]))) return old;
    for (const g of grids) {
      const s = titleSpot(g);
      if (s) return { ...s, path: location.pathname };
    }
    if (onHome()) return null; // no title recognized: nothing is added to this page
    if (grids.length) return { mode: "above", grids };
    // No section left: the toolbar stays available if there is something to unhide
    const stuck = hiddenOnPage().length || pageFilter() || sorting;
    return stuck && Date.now() - pathSince > 1200 ? { mode: "fixed" } : null;
  }

  let markedSec = null;
  function markSection(sec) {
    if (markedSec && markedSec !== sec) markedSec.removeAttribute("data-amasq-sec");
    if (sec && markedSec !== sec && getComputedStyle(sec).position === "static") sec.setAttribute("data-amasq-sec", "1");
    markedSec = sec;
  }
  const setStyle = (n, k, v) => { if (n.style[k] !== v) n.style[k] = v; };

  function putLine(s) {
    let place = "wrap", top = "", right = "";
    if (s.mode === "title") {
      const { sec, block, title } = s;
      if (line.parentElement !== sec || line.previousElementSibling !== block) sec.insertBefore(line, block.nextSibling);
      markSection(sec);
      setStyle(line, "fontFamily", getComputedStyle(title).fontFamily);
      const sr = sec.getBoundingClientRect(), cs = getComputedStyle(sec), tr = title.getBoundingClientRect(), mid = (tr.top + tr.bottom) / 2;
      // The title may take the full width, or be split ("Pinned" then "(2)"): measure the texts
      const inRow = (r) => r.width && r.top < mid + 10 && r.bottom > mid - 10;
      const range = document.createRange(), texts = [], walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        if (!walker.currentNode.data.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        const r = range.getBoundingClientRect();
        if (inRow(r)) texts.push(r);
      }
      let textRight = tr.left;
      for (const r of texts.sort((a, b) => a.left - b.left)) if (r.left < textRight + 40) textRight = Math.max(textRight, r.right);
      if (block.querySelector("[data-amasq-count]")) textRight += 100;
      // Carousel arrows or other elements already on the right of the title
      let limit = sr.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
      for (const r of texts) if (r.left > textRight) limit = Math.min(limit, r.left - 12);
      for (const n of block.querySelectorAll('button,a,input,[role="button"],[data-id="animated-pressable"]')) {
        if (n.contains(title)) continue;
        const r = n.getBoundingClientRect();
        if (inRow(r) && r.left >= textRight) limit = Math.min(limit, r.left - 8);
      }
      if (lineWidth() <= limit - textRight - 16) {
        place = "inline";
        top = Math.round(mid - sr.top - parseFloat(cs.borderTopWidth) - 16) + "px";
        right = Math.round(sr.right - parseFloat(cs.borderRightWidth) - limit) + "px";
      }
    } else {
      markSection(null);
      setStyle(line, "fontFamily", "");
      if (s.mode === "above") {
        // No title recognized: above the first section, in the block that contains them all
        const first = s.grids[0];
        let box = s.grids.length > 1 ? first.parentElement : first.parentElement.parentElement;
        while (box && !s.grids.every((g) => box.contains(g))) box = box.parentElement;
        let ref = first;
        while (ref.parentElement !== box) ref = ref.parentElement;
        if (ref === first) ref = [...box.children].find((n) => n !== line);
        if (line.parentElement !== box || line.nextElementSibling !== ref) box.insertBefore(line, ref);
      } else {
        place = "fixed";
        if (line.parentElement !== document.body) document.body.appendChild(line);
      }
    }
    setAttr(line, "data-place", place);
    setStyle(line, "top", top);
    setStyle(line, "right", right);
  }
  function lineWidth() {
    let w = 0;
    for (const n of line.children) { const cs = getComputedStyle(n); w += n.getBoundingClientRect().width + parseFloat(cs.marginLeft) + parseFloat(cs.marginRight) + 2; }
    return w;
  }

  // ---------- Menus of the toolbar ----------
  // ---------- Tooltips, in Alchemy's style: one for the whole script, on our own elements only ----------
  let tip = null, tipOf = null, tipWait = 0;
  function hideTip() {
    clearTimeout(tipWait);
    if (tip) tip.remove();
    tip = tipOf = null;
  }
  function showTip(node) {
    const text = node.isConnected && node.getAttribute(TIP);
    if (!text) return;
    hideTip();
    tipOf = node;
    tip = el("div", { id: "amasq-tip", role: "tooltip", textContent: text });
    if (text.length > 36) tip.dataset.long = "1";
    document.body.append(tip);
    const a = node.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, below = a.bottom + 8 + h <= innerHeight - 8;
    tip.style.left = Math.round(Math.max(8, Math.min(a.left + (a.width - w) / 2, innerWidth - w - 8))) + "px";
    tip.style.top = Math.round(below ? a.bottom + 8 : Math.max(8, a.top - 8 - h)) + "px";
  }
  const tipTarget = (e) => (e.target && e.target.closest ? e.target.closest("[" + TIP + "]") : null);
  window.addEventListener("pointerover", (e) => {
    const node = e.pointerType === "mouse" ? tipTarget(e) : null;
    if (node && node === tipOf) return;
    hideTip();
    if (!node || e.buttons || node.getAttribute("aria-expanded") === "true" && menu) return;
    tipWait = setTimeout(() => showTip(node), 300);
  }, true);
  window.addEventListener("focusin", (e) => { const node = tipTarget(e); if (node && !menu && tabbed && node.matches(":focus-visible")) showTip(node); }, true);
  let tabbed = false; // focus moved by the Tab key, not given back by a menu
  window.addEventListener("keydown", (e) => { tabbed = e.key === "Tab"; }, true);
  for (const type of ["focusout", "pointerdown", "keydown", "scroll", "wheel", "blur"]) window.addEventListener(type, hideTip, { capture: true, passive: true });
  document.documentElement.addEventListener("pointerleave", hideTip);

  let menu = null; // { key, node, from, note, undo }; from: button outside the toolbar
  const menuButton = () => menu.from || itemOf(menu.key);

  function toggleMenu(key, from) {
    if (menu && menu.key === key && menu.from === from) { closeMenu(); return; }
    closeMenu();
    menu = { key, from, node: el("div", { id: "amasq-menu", role: "menu" }) };
    for (const type of ["click", "mousedown", "pointerdown", "keydown"]) menu.node.addEventListener(type, (e) => e.stopPropagation());
    document.body.appendChild(menu.node);
    drawMenu();
    placeMenu();
    const first = menu.node.querySelector('[aria-checked="true"]') || menu.node.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }

  function closeMenu(refocus) {
    if (!menu) return;
    const b = menuButton();
    hideTip();
    menu.node.remove();
    menu = null;
    if (b) { setAttr(b, "aria-expanded", "false"); if (refocus) b.focus({ preventScroll: true }); }
  }

  function placeMenu() {
    const b = menuButton();
    if (!b || !b.isConnected) { closeMenu(); return; }
    setAttr(b, "aria-expanded", "true");
    const r = b.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, n = menu.node;
    const below = H - r.bottom - 22, above = r.top - 22, up = below < 220 && above > below;
    setStyle(n, "maxHeight", Math.max(120, Math.min(460, up ? above : below)) + "px");
    setStyle(n, "left", Math.round(Math.min(Math.max(12, r.right - n.offsetWidth), W - n.offsetWidth - 12)) + "px");
    setStyle(n, "top", up ? "auto" : Math.round(r.bottom + 6) + "px");
    setStyle(n, "bottom", up ? Math.round(H - r.top + 6) + "px" : "auto");
  }

  function drawMenu() {
    const n = menu.node, v = JSON.parse(lineSig), scroll = n.scrollTop;
    const had = n.contains(document.activeElement) ? [...n.querySelectorAll("button")].indexOf(document.activeElement) : -1;
    const pick = (label, checked, onclick, note) => {
      const b = el("button", { type: "button", role: "menuitemradio", onclick: () => { closeMenu(true); onclick(); } }, el("span", { textContent: label }));
      setAttr(b, "aria-checked", checked ? "true" : "false");
      if (note != null) b.append(el("small", { textContent: note }));
      return b;
    };
    const act = (label, onclick, title) => { const b = el("button", { type: "button", role: "menuitem", onclick }, el("span", { textContent: label })); if (title) setSaid(b, TIP, title); return b; };
    const out = [];
    if (menu.key === "sort") {
      for (const [k, label] of Object.entries(SORTS)) {
        if (k === "system" && v.inUniverse) continue; // a universe has a single system
        if (k === "az") out.push(el("hr", { className: "amasq-dots" }));
        out.push(pick(label, v.sort === k, () => {
          if (k === "mine" && !hasOrder()) startSort(); // no order yet: offer to create it
          else { setPageSort(k); save(); }
        }));
      }
    }
    if (menu.key === "type") {
      const { id, auto } = menu.from.dataset, now = lib.cats[id] || "";
      const set = (k) => { if (k) lib.cats[id] = k; else delete lib.cats[id]; save(); };
      out.push(pick(tx("type.auto", { type: CATS[auto] }), !now, () => set("")), el("hr", { className: "amasq-dots" }), ...Object.entries(CATS).map(([k, label]) => pick(label, now === k, () => set(k))));
    }
    if (menu.key === "order") {
      const uid = pageUniverseId();
      const others = () => Object.fromEntries(Object.entries(lib.mods).filter(([x]) => x !== uid)), rest = () => lib.off.filter((x) => x !== uid);
      out.push(pick(SORTS.alchemy, v.sort === "alchemy", () => setLib({ mods: others(), off: hasOrder() ? [...rest(), uid] : rest() })), pick(SORTS.mine, v.sort === "mine", () => {
        if (!hasOrder()) startSort(); // no order yet: offer to create it
        else setLib({ mods: others(), off: rest() });
      }), el("hr", { className: "amasq-dots" }), ...MODS.map((k) => pick(MODULE_SORTS[k], v.sort === k, () => setLib({ mods: { ...others(), [uid]: k } }))));
    }
    if (menu.key === "eye") {
      const entries = hiddenOnPage();
      const list = el("div", { className: "amasq-list" });
      for (const [kind, title] of Object.entries(KINDS)) {
        const rows = entries.filter(([k]) => k.startsWith(kind + ":")).sort((a, b) => a[1].name.localeCompare(b[1].name, locale()));
        if (!rows.length) continue;
        list.append(el("h4", { textContent: title + " (" + number(rows.length) + ")" }));
        for (const [key, x] of rows) {
          const name = el("div", { className: "amasq-name" }, el("span", { textContent: x.name || tx("unnamed") }));
          if (x.inLibrary) name.append(el("small", { textContent: tx("home.library") }));
          if (x.parent && !pageUniverseId()) name.append(el("small", { textContent: x.parent }));
          const b = act(tx("hidden.unhide"), () => { delete items[key]; if (onHome()) delete lib.home.hide[key]; save(); });
          setSaid(b, "aria-label", tx("hidden.unhideOf", { name: x.name || tx("unnamed") }));
          list.append(el("div", { className: "amasq-row" }, name, b));
        }
      }
      if (!entries.length) list.append(el("p", { textContent: tx("hidden.none") }));
      out.push(list);
      // Actions on the whole list, apart from it
      const undo = menu.undo;
      const wide = (label, onclick) => { const b = act(label, onclick); b.className = "amasq-wide"; b.insertAdjacentHTML("afterbegin", undo ? I_EYE : I_SHOW); return b; };
      if (undo) out.push(el("hr", {}), wide(tx("hidden.undo"), () => { menu.undo = null; if (onHome()) Object.assign(lib.home.hide, undo); else items = { ...items, ...undo }; save(); if (menu) drawMenu(); }));
      else if (entries.some(([, x]) => !x.inLibrary)) {
        out.push(el("hr", {}), wide(tx("hidden.all"), () => {
          const own = entries.filter(([, x]) => !x.inLibrary); // from the home page, the library is never changed as a whole
          for (const [k] of own) delete (onHome() ? lib.home.hide : items)[k];
          menu.undo = Object.fromEntries(own);
          save();
          if (menu) drawMenu();
        }));
      }
      const dim = el("button", { type: "button", role: "menuitemcheckbox", className: "amasq-switch", onclick: () => { reveal = !reveal; scan(); if (menu) drawMenu(); } }, el("span", { textContent: tx("hidden.dim") }));
      setAttr(dim, "aria-checked", reveal ? "true" : "false");
      const forms = el("button", { type: "button", role: "menuitemcheckbox", className: "amasq-switch", tip: tx("forms.why"), onclick: () => { setLib({ forms: !lib.forms }); if (menu) drawMenu(); } }, el("span", { textContent: tx("forms.label") }));
      setAttr(forms, "aria-checked", lib.forms ? "true" : "false");
      const file = filePicker();
      out.push(el("hr", {}), dim, ...(listPage() || onHome() ? [] : [forms]), el("hr", {}), el("div", { className: "amasq-pair" },
        act(tx("file.export"), () => { exportList(); menu.note = tx("file.exported", { file: exportName() }); drawMenu(); placeMenu(); }, tx("file.exportWhy")),
        act(tx("file.import"), () => file.click(), tx("file.importWhy"))), file);
      if (menu.note) out.push(el("p", { className: "amasq-info", role: "status", textContent: menu.note }));
    }
    n.replaceChildren(...out);
    setAttr(n, "data-key", menu.key);
    setAttr(n, "aria-label", tx({ sort: "line.sort", order: "line.moduleOrder", eye: "hidden.title", type: "type.title" }[menu.key]));
    n.scrollTop = scroll;
    if (had >= 0) { const all = n.querySelectorAll("button"); const b = all[Math.min(had, all.length - 1)]; if (b) b.focus({ preventScroll: true }); else closeMenu(true); }
  }

  window.addEventListener("pointerdown", (e) => {
    if (menu && !menu.node.contains(e.target) && !(menu.from && menu.from.contains(e.target)) && !(line && line.contains(e.target) && e.target.closest('[data-k="' + menu.key + '"]'))) closeMenu();
  }, true);
  window.addEventListener("keydown", (e) => {
    if (!menu) return;
    const all = [...menu.node.querySelectorAll("button")], i = all.indexOf(document.activeElement);
    const go = { ArrowDown: i + 1, ArrowUp: i < 0 ? all.length - 1 : i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === "Escape") closeMenu(true);
    else if (e.key === "Tab") { closeMenu(true); return; } // tabbing resumes from the toolbar
    else if (go === undefined || !all.length) return;
    else all[(go + all.length) % all.length].focus();
    e.preventDefault();
    e.stopPropagation();
  }, true);
  window.addEventListener("scroll", (e) => { if (menu && !menu.node.contains(e.target)) placeMenu(); }, true);
  window.addEventListener("resize", () => scheduleScan());

  function filePicker() {
    const tell = (text) => { if (menu) { menu.note = text; drawMenu(); placeMenu(); } }; // answer shown in the menu
    const file = el("input", { type: "file", accept: "application/json,.json" });
    file.style.display = "none";
    file.addEventListener("change", async () => {
      const f = file.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        const add = cleanItems(data && data.items);
        const addOrders = cleanOrders(data && data.orders);
        const addLib = cleanLib(data && data.library);
        const h = addLib.home, addHome = !!(h.cat || h.pins.length || Object.keys(h.hide).length);
        const n = Object.keys(add).length, o = Object.keys(addOrders).length, c = Object.keys(addLib.cats).length;
        if (!n && !o && !c && !addLib.order.length && !Object.keys(addLib.pins).length && !Object.keys(addLib.views).length && !Object.keys(addLib.mods).length && !addHome) throw new Error("empty");
        if (data.library && typeof data.library.forms === "boolean") lib.forms = addLib.forms;
        Object.assign(lib.cats, addLib.cats);
        if (addLib.order.length) { lib.order = addLib.order; lib.sort = addLib.sort; }
        items = { ...items, ...add };
        Object.assign(orders, addOrders);
        lib.off = lib.off.filter((x) => !Object.hasOwn(addOrders, x));
        for (const x of Object.keys(addOrders)) delete lib.mods[x];
        Object.assign(lib.mods, addLib.mods);
        Object.assign(lib.pins, addLib.pins);
        Object.assign(lib.views, addLib.views);
        if (addHome) {
          Object.assign(lib.home.hide, h.hide);
          lib.home.pins = [...new Set([...lib.home.pins, ...h.pins])].filter((k) => !Object.hasOwn(lib.home.hide, k));
          if (h.cat) lib.home.cat = h.cat;
        }
        if (addLib.pins.library) lib.sort = addLib.sort;
        lib.off = lib.off.filter((x) => !Object.hasOwn(addLib.pins, x));
        save();
        const got = [n && tx("file.gotItems", { n }), o && tx("file.gotModules", { n: o }), addLib.order.length && tx("file.gotUniverses"), c && tx("file.gotTypes", { n: c })].filter(Boolean).join(", ") || tx("file.gotRest");
        tell(got[0].toUpperCase() + got.slice(1) + ".");
      } catch (_) { tell(tx("file.bad")); }
    });
    return file;
  }

  const exportName = () => "a-organizer-" + new Date().toLocaleDateString("sv") + ".json"; // sv: YYYY-MM-DD
  function exportList() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, items, orders, library: { sort: lib.sort, order: lib.order, pins: lib.pins, cats: lib.cats, forms: lib.forms, views: lib.views, mods: lib.mods, home: lib.home } }, null, 2)], { type: "application/json" }));
    el("a", { href: url, download: exportName() }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  // ---------- Style ----------
  const style = document.createElement("style");
  style.id = "amasq-style";
  style.textContent = `
    [data-amasq="off"],[data-amasq-gone],[data-amasq-filter],[data-amasq-spare]{display:none!important}
    .amasq-blank{order:99999;pointer-events:none}
    [data-amasq-pin]{position:relative}
    .amasq-pin{position:absolute;top:16px;left:14px;z-index:30;width:28px;height:28px;margin:0;padding:0;display:flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:rgba(15,15,18,.78);color:#e2b45c;cursor:pointer}
    .amasq-pin svg{display:block;width:15px;height:15px}
    .amasq-pin:hover{background:rgba(60,60,68,.95);color:#fff}
    .amasq-pin:focus-visible{outline:2px solid #fff;outline-offset:1px}
    [data-amasq-form="off"]{display:none!important}
    [data-amasq-form="dim"]{opacity:.4}
    .amasq-more{flex:none;align-self:stretch;order:-1;grid-column:1/-1;justify-self:start;margin:0;padding:4px 8px;border:0;border-radius:8px;background:none;color:rgba(255,255,255,.6);font:12px/1.4 Nominee,system-ui,sans-serif;text-align:left;cursor:pointer}
    [role="listbox"]~.amasq-more{order:0;padding:8px 14px;border-top:1px solid rgba(255,255,255,.12);border-radius:0}
    .amasq-more:hover{color:#fff;text-decoration:underline}
    .amasq-more:focus-visible{outline:2px solid rgba(255,255,255,.7);outline-offset:-2px}
    [data-amasq-empty]::after{content:attr(data-amasq-empty);grid-column:1/-1;flex:none;padding:18px 4px;font:13px Nominee,system-ui,sans-serif;color:rgba(255,255,255,.6)}
    [data-amasq="dim"]>:not(.amasq-btn){opacity:.35;filter:grayscale(1)}
    [data-id="column"]:has(>.amasq-btn),[data-id="paged-grid-column"]:has(>.amasq-btn){position:relative}
    .amasq-btn{position:absolute;top:10px;right:10px;z-index:30;width:30px;height:30px;padding:0;display:flex;align-items:center;justify-content:center;
      border:1px solid rgba(255,255,255,.2);border-radius:999px;background:rgba(15,15,18,.78);color:#fff;cursor:pointer;opacity:0;transition:opacity .15s}
    :hover>.amasq-btn,.amasq-btn:focus-visible,[data-amasq="dim"]>.amasq-btn{opacity:1}
    #amasq-sheet{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:22px;box-sizing:border-box;background:rgba(10,11,14,.74)}
    #amasq-sheet .amasq-card{box-sizing:border-box;width:600px;max-width:100%;max-height:min(760px,calc(100vh - 44px));display:flex;flex-direction:column;background:#101217;color:#eee;border:0;border-radius:8px;box-shadow:0 0 0 6px #1f2126,0 24px 80px rgba(0,0,0,.6);font:500 14px/1.55 Nominee,system-ui,sans-serif;outline:none;user-select:text;-webkit-user-select:text}
    #amasq-sheet .amasq-card{position:relative;overflow:visible!important}
    #amasq-sheet .amasq-card::after{content:"";position:absolute;inset:-6px;border:1px solid rgba(255,255,255,.1);border-radius:14px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,transparent);mask-image:linear-gradient(#fff,transparent)}
    #amasq-sheet .amasq-x{position:absolute;top:10px;left:calc(100% + 18px);z-index:3;box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:60px;height:60px;margin:0;padding:6px;border:0;border-radius:99px;background:#1a1c21;color:#fff;cursor:pointer}
    #amasq-sheet .amasq-x::before{content:"";position:absolute;inset:0;border:1px solid rgba(255,255,255,.14);border-radius:99px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,transparent);mask-image:linear-gradient(#fff,transparent)}
    #amasq-sheet .amasq-x svg{width:24px;height:24px;opacity:.5;transition:opacity .15s}
    #amasq-sheet .amasq-x:is(:hover,:focus-visible) svg{opacity:1}
    @media (max-width:780px){#amasq-sheet .amasq-x{top:8px;left:auto;right:8px;width:44px;height:44px;padding:4px}}
    #amasq-sheet .amasq-x:hover{background:linear-gradient(rgba(255,255,255,.1) 0 0) content-box,#1a1c21}
    #amasq-sheet :focus-visible{outline:2px solid rgba(255,255,255,.7);outline-offset:-2px}
    #amasq-sheet .amasq-bar{position:absolute;top:0;left:0;right:0;z-index:2;box-sizing:border-box;height:56px;padding:0 56px 0 24px;border-radius:8px 8px 0 0;font:700 14px/56px NomineeExtended,system-ui,sans-serif;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:#101217;border-bottom:1px solid rgba(255,255,255,.12);opacity:0;visibility:hidden;transition:opacity .15s,visibility .15s;pointer-events:none}
    #amasq-sheet [data-past] .amasq-bar{opacity:1;visibility:visible}
    #amasq-sheet .amasq-scroll{display:block;flex:1 1 auto!important;min-height:0!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;border-radius:8px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
    #amasq-sheet .amasq-banner{position:relative;display:block;height:clamp(120px,26vh,200px);overflow:hidden;background:linear-gradient(135deg,color-mix(in srgb,var(--amasq-accent) 45%,#101217),#101217)}
    #amasq-sheet .amasq-pic{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;object-fit:cover}
    #amasq-sheet .amasq-banner::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,rgba(16,18,23,.05) 15%,rgba(16,18,23,.8) 66%,#101217)}
    #amasq-sheet [hidden]{display:none!important}
    #amasq-sheet .amasq-names{position:absolute;left:24px;right:24px;bottom:8px;z-index:1;display:block;text-shadow:0 1px 8px rgba(0,0,0,.7)}
    #amasq-sheet h2{margin:0;font:700 20px/1.25 NomineeExtended,system-ui,sans-serif;color:#fff;overflow-wrap:anywhere}
    #amasq-sheet .amasq-names p{margin:2px 0 0;font-size:13px;font-weight:700;color:#c4b998}
    #amasq-sheet .amasq-back{position:absolute;inset:0;display:block}
    #amasq-sheet .amasq-in{display:flex;flex-direction:column;gap:14px;padding:12px 24px 24px}
    #amasq-sheet .amasq-in>:empty{display:none}
    #amasq-sheet .amasq-in>*{flex:none}
    #amasq-sheet .amasq-chips{display:flex;flex-direction:row;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
    #amasq-sheet .amasq-chips li{margin:0;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.08);color:#c4b998;font-size:12px;font-weight:700}
    #amasq-sheet .amasq-chips li:first-child:not([data-amasq-tip]){background:color-mix(in srgb,var(--amasq-accent) 22%,transparent);color:#fff}
    #amasq-sheet .amasq-shots{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
    #amasq-sheet .amasq-shots button{display:block;padding:0;border:0;border-radius:8px;overflow:hidden;aspect-ratio:16/9;background:rgba(255,255,255,.07);cursor:zoom-in}
    #amasq-sheet .amasq-shots [aria-pressed="true"]{box-shadow:0 0 0 2px var(--amasq-accent)}
    #amasq-sheet .amasq-shots img{display:block;width:100%;height:100%;object-fit:cover}
    #amasq-sheet .amasq-large{display:block;width:100%;margin:8px 0 0;padding:0;border:0;border-radius:10px;overflow:hidden;background:rgba(0,0,0,.35);cursor:zoom-out}
    #amasq-sheet .amasq-large img{display:block;width:100%;height:auto;min-height:60px}
    #amasq-sheet .amasq-head{margin:4px 0 8px;font:700 10px/1.3 NomineeExtended,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#c4b998}
    #amasq-sheet .amasq-counts{display:block;overflow:hidden;border-radius:14px;background:rgba(255,255,255,.04)}
    #amasq-sheet .amasq-counts ul{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin:0 0 -1px;padding:0;list-style:none}
    #amasq-sheet .amasq-counts li{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;margin:0;padding:16px 4px;border-bottom:1px solid rgba(255,255,255,.1);text-align:center}
    #amasq-sheet .amasq-counts i{display:block;height:20px;color:#c4b998}
    #amasq-sheet .amasq-counts svg{display:block;width:20px;height:20px}
    #amasq-sheet .amasq-counts b{margin:8px 0 2px;font:700 13px/1.2 Nominee,system-ui,sans-serif;color:#fff}
    #amasq-sheet .amasq-counts span{max-width:100%;font:500 11px/1.3 Nominee,system-ui,sans-serif;text-transform:uppercase;color:#a0a0a8;overflow-wrap:break-word}
    #amasq-sheet .amasq-care{margin:0;font-size:13px;color:#c4c4cb}
    @media (max-width:520px){#amasq-sheet .amasq-counts ul{grid-template-columns:repeat(3,minmax(0,1fr))}#amasq-sheet .amasq-shots{grid-template-columns:repeat(3,minmax(0,1fr))}}
    #amasq-sheet .amasq-text{display:block;overflow-wrap:anywhere}
    #amasq-sheet .amasq-text>:last-child{margin-bottom:0}
    .amasq-extra{display:flex;flex-direction:column;flex:none}
    .amasq-extra hr{flex:none;width:auto;height:1px;margin:6px 8px;border:0;background:rgba(255,255,255,.1)}
    .amasq-act:not(.amasq-same){flex:none;box-sizing:border-box;display:flex;flex-direction:row;align-items:center;gap:10px;width:100%;height:36px;margin:0;padding:0 10px;border:0;border-radius:8px;background:none;color:rgba(255,255,255,.5);font-family:inherit;font-size:12px;font-weight:500;line-height:1;text-align:left;cursor:pointer}
    .amasq-act i{display:block;flex:none;width:14px;height:14px}
    .amasq-act:not(.amasq-same):hover,.amasq-act:focus-visible{background:rgba(255,255,255,.1);color:#fff}
    .amasq-act:focus-visible{outline:2px solid rgba(255,255,255,.6);outline-offset:-2px}
    #amasq-sheet .amasq-wait{min-height:120px}
    .amasq-extra{width:100%}
    .amasq-same svg{display:block}
    .amasq-wing{--w:33px;--r:8px;position:absolute;top:0;right:0;height:100%;z-index:-1;box-sizing:border-box;display:flex;flex-direction:row;align-items:stretch;padding:0 var(--w) 0 3px;border-radius:var(--r);
      background:rgba(12,12,16,.66);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);clip-path:inset(0 0 0 100%);transition:clip-path .15s ease-out .2s}
    :is([data-id="card-popover-container"],[data-id="card-hover-menu"]):is(:hover,:has(.amasq-wing :focus-visible))>.amasq-wing{clip-path:inset(0 0 0 0);transition-delay:0s}
    :is([data-id="card-popover-container"],[data-id="card-hover-menu"]):has(.amasq-wing :focus-visible){opacity:1!important}
    .amasq-wing::after{content:"";position:absolute;top:22%;bottom:22%;right:var(--w);width:1px;background:rgba(255,255,255,.28)}
    .amasq-wing button,.amasq-wing button:is(:hover,:active,:focus){flex:none;width:30px;margin:0;padding:0;border:0!important;border-radius:6px;background:none!important;box-shadow:none!important;filter:none!important;transform:none!important;outline:none;color:#fff;opacity:.85;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .amasq-wing button:hover{opacity:1}
    .amasq-wing button:focus-visible{opacity:1;outline:2px solid #fff!important;outline-offset:-2px}
    .amasq-wing[data-tight="1"] button:not(:last-child),.amasq-wing[data-tight="0"]{display:none}
    [data-amasq="dim"]:hover>:not(.amasq-btn){opacity:.8}
    @media (prefers-reduced-motion:reduce){.amasq-wing{transition-duration:0s}}
    .amasq-tile{position:fixed;z-index:2147483000;box-sizing:border-box;min-width:180px;padding:6px;display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:#1b1b1f;box-shadow:0 2px 12px rgba(0,0,0,.5);font-family:Nominee,system-ui,sans-serif}
    #amasq-sheet .amasq-text p{margin:0 0 10px}
    #amasq-sheet .amasq-text h3,#amasq-sheet .amasq-text h4{margin:14px 0 6px;font:700 15px/1.35 Nominee,system-ui,sans-serif;color:#fff}
    #amasq-sheet .amasq-text h4{font-size:14px}
    #amasq-sheet .amasq-text ul,#amasq-sheet .amasq-text ol{display:block;margin:0 0 10px;padding-left:22px;list-style:disc outside}
    #amasq-sheet .amasq-text ol{list-style:decimal outside}
    #amasq-sheet .amasq-text li{display:list-item;margin:2px 0}
    #amasq-sheet .amasq-text a{color:#fff;text-decoration:underline}
    #amasq-sheet .amasq-text strong{font-weight:700}
    #amasq-sheet .amasq-text em{font-style:italic}
    #amasq-sheet .amasq-text hr{height:1px;margin:12px 0;border:0;background:rgba(255,255,255,.12)}
    #amasq-sheet .amasq-text .amasq-hook{font-size:15px;font-weight:600;color:#fff}
    #amasq-sheet .amasq-text .amasq-soft{font-size:12px;color:#a5a5ad}
    .amasq-btn:hover{background:rgba(60,60,68,.95)}
    @media (hover:none){.amasq-btn{opacity:.8}}
    [data-amasq-flow]>[data-id="paged-grid-page"]{display:contents!important}
    [data-amasq-flow] [data-id="paged-grid-column"]{flex:0 0 calc((100% - (var(--amasq-n) - 1)*16px)/var(--amasq-n));scroll-snap-align:start;padding-top:4px}
    [data-amasq-count]::after{content:attr(data-amasq-count);margin-left:10px;font:600 12px Nominee,system-ui,sans-serif;color:rgba(255,255,255,.5)}
    [data-amasq-sec]{position:relative}
    #amasq-line{display:flex;flex-direction:row;align-items:center;gap:2px;box-sizing:border-box;color:#d6d6da;font-family:Nominee,system-ui,sans-serif;text-shadow:0 0 2px rgba(0,0,0,.6),0 1px 4px rgba(0,0,0,.85);z-index:6}
    #amasq-line[data-place="inline"]{position:absolute;height:32px;width:max-content}
    #amasq-line[data-place="wrap"]{position:relative;flex-wrap:wrap;justify-content:flex-end;flex:none;grid-column:1/-1;width:100%;min-height:32px;margin:0 0 6px}
    #amasq-line[data-place="fixed"]{position:fixed;top:84px;right:16px;z-index:2147482000;flex-wrap:wrap;max-width:calc(100vw - 32px);border-radius:16px;background:rgba(20,20,22,.88)}
    #amasq-line .amasq-it{flex:none;box-sizing:border-box;display:flex;flex-direction:row;align-items:center;gap:6px;height:32px;margin:0;padding:0 12px;border:0;border-radius:999px;background:none;
      color:#d6d6da;font:500 11px/1 inherit;font-family:inherit;font-size:11px;line-height:1;letter-spacing:.01em;text-transform:none;text-shadow:inherit;white-space:nowrap;cursor:pointer}
    #amasq-line .amasq-it[aria-expanded="false"][data-k="fold"]{color:#b4b4ba}
    #amasq-line .amasq-it span{max-width:340px;overflow:hidden;text-overflow:ellipsis;line-height:1.4}
    #amasq-line .amasq-it svg{flex:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
    #amasq-line .amasq-it:hover{color:#fff;background:rgba(255,255,255,.08)}
    #amasq-line .amasq-it[aria-pressed="true"],#amasq-line .amasq-it[data-lit],#amasq-line .amasq-it[aria-haspopup][aria-expanded="true"]{color:#fff;background:rgba(255,255,255,.16)}
    #amasq-line .amasq-it:focus-visible{outline:2px solid #fff;outline-offset:-2px}
    #amasq-line .amasq-sep{flex:none;width:1px;height:18px;margin:0 6px;background:rgba(255,255,255,.16)}
    #amasq-line .amasq-note{flex:none;padding:0 12px;font-size:11px;color:#b4b4ba}
    #amasq-menu{position:fixed;z-index:2147483000;box-sizing:border-box;width:max-content;min-width:190px;max-width:min(400px,calc(100vw - 24px));overflow-y:auto;padding:6px;display:flex;flex-direction:column;
      background:#1b1b1f;color:#eee;border:1px solid rgba(255,255,255,.1);border-radius:14px;box-shadow:0 2px 12px rgba(0,0,0,.5);font:500 13px/1.4 Nominee,system-ui,sans-serif}
    #amasq-menu button{flex:none;box-sizing:border-box;display:flex;flex-direction:row;align-items:center;gap:10px;min-height:36px;margin:0;padding:5px 12px;border:0;border-radius:8px;background:none;color:#eee;font:500 13px/1.3 Nominee,system-ui,sans-serif;text-align:left;cursor:pointer}
    #amasq-menu button:hover,#amasq-menu button:focus-visible{background:rgba(255,255,255,.1);color:#fff}
    #amasq-menu button:focus-visible{outline:2px solid rgba(255,255,255,.7);outline-offset:-2px}
    #amasq-menu [aria-checked]::before{content:"";flex:none;width:12px;font-weight:700}
    #amasq-menu [aria-checked="true"]::before{content:"✓"}
    #amasq-menu [aria-checked] small{margin-left:auto;padding-left:14px}
    #amasq-menu small{color:#a0a0a8;font-size:11px}
    #amasq-menu hr{flex:none;width:auto;height:1px;margin:6px 8px;border:0;background:rgba(255,255,255,.12)}
    #amasq-menu .amasq-list{display:flex;flex-direction:column;width:100%;min-width:min(300px,100%)}
    #amasq-menu h4{margin:10px 12px 4px;font:700 10px/1.3 NomineeExtended,system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#c4b998}
    #amasq-menu p{margin:8px 12px;color:#c4c4cb}
    #amasq-line .amasq-it:disabled{opacity:.4;cursor:default;background:none}
    #amasq-menu .amasq-switch::before{display:none}
    #amasq-menu .amasq-switch{justify-content:space-between}
    #amasq-menu .amasq-switch::after{content:"";flex:none;width:36px;height:20px;border-radius:10px;background:radial-gradient(circle at 10px 10px,#fff 7.5px,transparent 8px) rgba(255,255,255,.2)}
    #amasq-menu .amasq-switch[aria-checked="true"]::after{background:radial-gradient(circle at 26px 10px,#fff 7.5px,transparent 8px) #8a6c3c}
    #amasq-menu .amasq-dots{height:0;background:none;border-top:1px dashed rgba(255,255,255,.3)}
    #amasq-menu .amasq-wide{justify-content:center;margin:8px 12px 4px;border-radius:99px;background:#fff;color:#8a6c3c;font:900 10px/1 NomineeExtended,system-ui,sans-serif;letter-spacing:.4px;text-transform:uppercase}
    #amasq-menu .amasq-wide:is(:hover,:focus-visible){background:#f0e9da;color:#8a6c3c}
    #amasq-menu .amasq-pair{display:flex;flex-direction:row;gap:4px}
    #amasq-menu .amasq-pair button{flex:1;justify-content:center}
    #amasq-menu .amasq-info{max-width:276px;color:#a5a5ad}
    #amasq-menu .amasq-row{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:10px;width:100%;min-width:0;padding-left:12px;box-sizing:border-box}
    #amasq-menu .amasq-row button{margin-left:auto;white-space:nowrap}
    #amasq-menu .amasq-name{flex:0 1 auto;min-width:0;padding:5px 0;display:flex;flex-direction:column}
    #amasq-menu .amasq-name span{white-space:normal;overflow-wrap:anywhere}

    [data-amasq-ordered]{reading-flow:grid-order}
    [data-amasq-flow][data-amasq-ordered]{reading-flow:flex-visual}
    :is([data-id="column"],[data-id="paged-grid-column"]):has(>.amasq-sort){position:relative}
    :is([data-id="column"],[data-id="paged-grid-column"]):has(>.amasq-sort)>.amasq-btn{display:none}
    .amasq-sort{position:absolute;inset:0;z-index:40;box-sizing:border-box;display:flex;flex-direction:row;align-items:center;justify-content:space-between;padding:0 10px;
      border:2px dashed rgba(255,255,255,.55);border-radius:12px;background:rgba(10,10,14,.28);cursor:grab;user-select:none}
    .amasq-sort:hover{border-color:#fff;background:rgba(10,10,14,.12)}
    .amasq-mv{width:34px;height:34px;padding:0;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.25);border-radius:999px;background:rgba(15,15,18,.85);color:#fff;cursor:pointer}
    .amasq-mv.amasq-far{position:absolute;bottom:10px;left:10px;width:30px;height:30px}
    .amasq-mv.amasq-far.amasq-next{left:auto;right:10px}
    .amasq-cat{display:block;margin:0;position:absolute;top:10px;left:50%;transform:translateX(-50%);box-sizing:border-box;max-width:calc(100% - 20px);height:28px;padding:0 28px 0 12px;-webkit-appearance:none;appearance:none;border:1px solid rgba(255,255,255,.25);border-radius:999px;color:#fff;font:500 12px/1 Nominee,system-ui,sans-serif;cursor:pointer;
      background:rgba(15,15,18,.88) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E") no-repeat right 10px center}
    .amasq-cat span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.4}
    .amasq-cat:is(:hover,[aria-expanded="true"]){background-color:#2a2a30}
    .amasq-cat:focus-visible{outline:2px solid #fff;outline-offset:2px}
    .amasq-cat[data-set]{border-color:#fff;font-weight:600}
    .amasq-mv:hover{background:rgba(60,60,68,.95)}
    .amasq-mv:focus-visible{outline:2px solid #fff;outline-offset:2px}
    .amasq-mv.amasq-next svg{transform:scaleX(-1)}
    .amasq-mv[aria-disabled]{opacity:.25;cursor:default}
    [data-amasq-grab]{opacity:.4}
    .amasq-grabbing,.amasq-grabbing *{cursor:grabbing!important;user-select:none!important}
    #amasq-tip{position:fixed;z-index:2147483003;box-sizing:border-box;width:max-content;max-width:300px;padding:7px 14px;border:1px solid rgba(255,255,255,.1);border-radius:99px;background:#1b1b1f;box-shadow:0 2px 12px rgba(0,0,0,.5);color:#fff;
      font:700 10px/1.3 NomineeExtended,Nominee,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;text-align:center;pointer-events:none}
    #amasq-tip[data-long]{border-radius:14px;font:500 12px/1.4 Nominee,system-ui,sans-serif;letter-spacing:0;text-transform:none;text-align:left}
    #amasq-chip{position:fixed;left:0;top:0;z-index:2147483002;max-width:260px;padding:8px 12px;border-radius:10px;background:#17171b;color:#fff;border:1px solid rgba(255,255,255,.3);
      font:600 13px Nominee,system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.5)}
    #amasq-mark{position:fixed;z-index:2147483001;display:none;border-radius:4px;background:#fff;box-shadow:0 0 0 2px rgba(0,0,0,.45),0 0 14px rgba(255,255,255,.8);pointer-events:none}
    #amasq-say{position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  `;
  document.head.appendChild(style);

  scan();
  new MutationObserver(() => {
    if (document.querySelector(MENU)) dressMenus();
    if (document.querySelector(MODAL + ',[role="listbox"]')) scanForms(); // right away: nothing flickers in a form
    scheduleScan();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-checked"] });
  // Safety net: page or content changes without added elements
  setInterval(scan, 2000);
})();
