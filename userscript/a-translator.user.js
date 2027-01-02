// ==UserScript==
// @name         A-Translator
// @namespace    https://github.com/BriocheMasquee
// @version      3.0.0
// @description  Unofficial Alchemy VTT UI translator (dictionary-based)
// @author       Brioche Masquée
// @match        https://app.alchemyrpg.com/*
// @run-at       document-end
// @grant        none
// @homepageURL  https://github.com/BriocheMasquee/a-toolbox
// @supportURL   https://github.com/BriocheMasquee/a-toolbox/issues
// @downloadURL  https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-translator.user.js
// @updateURL    https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-translator.user.js
// @license      MIT
// ==/UserScript==

(() => {
  "use strict";

  const SCRIPT_VERSION =
    (typeof GM_info !== "undefined" && GM_info?.script?.version) ||
    (typeof GM !== "undefined" && GM?.info?.script?.version) ||
    "dev";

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
    id: "a-translator", name: "A-Translator", version: SCRIPT_VERSION, color: "#2f6fb5", note: "Interface translation",
    icon: "<circle cx='12' cy='12' r='9'/><path d='M3 12h18'/><path d='M12 3c2.4 2.6 3.6 5.6 3.6 9S14.4 18.4 12 21c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z'/>"
  })) return; // switched off by the user

  // =========================
  // SETTINGS
  // =========================
  const KEY_DICT = "__alchemy_translate_dict__";
  const KEY_ENABLED = "__alchemy_translate_enabled__";
  const KEY_DICT_META = "__alchemy_translate_dict_meta__";
  const KEY_META_LEGACY = "__alchemy_translate_meta__";
  const KEY_USER_TEXTS = "__alchemy_translate_user_texts__";
  const KEY_USER_TEXTS_CLEANED = "__alchemy_translate_user_texts_cleaned__";

  // V2 dictionary pack storage. These keys are added without replacing the legacy
  // single-dictionary storage yet, so v1.x data remains fully compatible.
  const KEY_DICT_PACKS = "__alchemy_translate_dict_packs__";
  const KEY_ACTIVE_PACK_IDS = "__alchemy_translate_active_pack_ids__";
  // Last active dictionaries of each language: { fr: ["fr-core", "fr-dd5", ...] }.
  const KEY_LAST_STACKS = "__alchemy_translate_last_stacks__";
  const KEY_AUTO_SYSTEM = "__alchemy_translate_auto_system__"; // option of the versions before 3, always on since
  const KEY_UPDATE_CHECK = "__alchemy_translate_update_check__";

  const GITHUB_DICTIONARIES_MANIFEST_URLS = [
    "https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/dictionaries/manifest.json",
    "https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/manifest.json"
  ];

  const GITHUB_DICTIONARIES_API_URL =
    "https://api.github.com/repos/BriocheMasquee/a-toolbox/contents/dictionaries?ref=main";

  // =========================
  // CORE
  // =========================
  const core =
    window.__AlchemyTranslateCore__ ||
    (window.__AlchemyTranslateCore__ = {
      dict: new Map(),
      userTexts: new Set(),
      userTextsMax: 2000,
      recentUserValuesByScopeKey: new Map(),
      recentUserValuesTTLms: 10 * 60 * 1000,
      enabled: true,

      textOrig: new WeakMap(),
      touchedText: new Set(),
      touchedEls: new Set(),
      mutatingText: new WeakSet(), // kept for compatibility, no longer used by the engine
      lastSetText: new WeakMap(),
      lastSetAttr: new WeakMap(), // el -> { attrName: lastValueWeWrote }
      _phraseParents: new WeakSet(), // parents whose pieces are currently translated as one phrase
      scoped: new Map(),
      gameSystem: "", // Alchemy key of the system of the open game or universe ("mb", "5e"...), "" when not known
      loadedPackIds: [],

      // Pattern entries: dictionary keys containing {placeholders}, e.g.
      // "{n} dice rolled" = "{n} dés lancés". Compiled in loadDictFromStorage().
      patterns: [],
      _harvestAt: new Map(),
      _pruneAt: 2000,

      obs: null,
      isApplying: false,
      applyScheduled: false,

      loadEnabledFromStorage() {
        try {
          const v = localStorage.getItem(KEY_ENABLED);
          if (v === null) {
            this.enabled = true;
            return this.enabled;
          }
          this.enabled = v === "1" || v === "true";
        } catch (_) {
          this.enabled = true;
        }
        return this.enabled;
      },

      saveEnabledToStorage() {
        try {
          localStorage.setItem(KEY_ENABLED, this.enabled ? "1" : "0");
        } catch (_) {}
      },

      setEnabled(v) {
        const next = !!v;
        if (next === this.enabled) return this.enabled;
        if (next) this.enable();
        else this.disable();
        return this.enabled;
      },

      disable() {
        this.enabled = false;
        this.saveEnabledToStorage();

        try {
          this.obs?.disconnect();
        } catch (_) {}
        this.obs = null;

        this.isApplying = true;
        try {
          for (const t of this.touchedText) this.restoreTextNode(t);
          for (const el of this.touchedEls) this.restoreAttributes(el);
          this._forgetTouched();
        } finally {
          this.isApplying = false;
        }
      },

      // Everything is back in English and nobody watches the page any more: the texts found at the next start are the
      // true ones, not those remembered here.
      _forgetTouched() {
        for (const t of this.touchedText) {
          if (!t.isConnected) continue;
          this.textOrig.delete(t);
          this.lastSetText.delete(t);
          if (t.parentElement) this._phraseParents.delete(t.parentElement);
          if (t.parentElement?.parentElement) this._phraseParents.delete(t.parentElement.parentElement);
          this.touchedText.delete(t);
        }
        for (const el of this.touchedEls) {
          if (!el.isConnected) continue;
          for (const a of ["title", "aria-label", "placeholder"]) delete el.dataset[this._attrKey(a)];
          this.lastSetAttr.delete(el);
          this.touchedEls.delete(el);
        }
      },

      enable() {
        this.enabled = true;
        this.saveEnabledToStorage();

        this.loadDictFromStorage();
        this.ensureObserver();

        if (this.dict.size > 0 && document.body) {
          setTimeout(() => {
            if (!this.enabled) return;
            this.scanTranslate(document.body);
          }, 0);
        } else {
          this.scheduleApplyTouched();
        }
      },

      // Plural categories (zero / one / two / few / many / other) follow the language of the active core dictionary.
      _setPluralLang(lang) {
        let rules = null;
        const tryLang = (l) => { try { return new Intl.PluralRules(l); } catch (_) { return null; } };
        rules = tryLang(String(lang || "").replace(/_/g, "-")) || tryLang("en");
        this.pluralLang = String(lang || "en");
        this._plural = rules;
      },

      // English dates ("Apr 2026", "December 11, 2026", "11 Dec 2026") written in the language of the active core
      // dictionary, formatted by the browser (Intl). Only a text that is entirely a date is converted, and only when
      // that language is not English; nothing else is touched.
      _translateDate(text) {
        const lang = String(this.pluralLang || "en").replace(/_/g, "-");
        if (!lang || /^en(-|$)/i.test(lang)) return null;
        const str = String(text || "").trim();
        if (str.length < 7 || str.length > 30 || !/\d{4}/.test(str)) return null;

        const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
        const FULL = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
        const mon = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?";
        let m, month, day = null, year;
        if ((m = new RegExp("^" + mon + "\\s+(\\d{4})$", "i").exec(str))) { month = m[1]; year = m[2]; }
        else if ((m = new RegExp("^" + mon + "\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})$", "i").exec(str))) { month = m[1]; day = m[2]; year = m[3]; }
        else if ((m = new RegExp("^(\\d{1,2})(?:st|nd|rd|th)?\\s+" + mon + ",?\\s+(\\d{4})$", "i").exec(str))) { day = m[1]; month = m[2]; year = m[3]; }
        else return null;

        const idx = MONTHS.indexOf(month.slice(0, 3).toLowerCase());
        const y = Number(year), d = day === null ? 1 : Number(day);
        if (idx < 0 || y < 1900 || y > 2100 || d < 1 || d > 31) return null;
        const date = new Date(Date.UTC(y, idx, d));
        if (date.getUTCMonth() !== idx) return null; // e.g. "Feb 30, 2026"

        const long = FULL.includes(month.replace(/\.$/, "").toLowerCase());
        const opts = { timeZone: "UTC", year: "numeric", month: long ? "long" : "short" };
        if (day !== null) opts.day = "numeric";
        let out;
        try {
          const key = lang + "|" + JSON.stringify(opts);
          this._dateFmt = this._dateFmt || new Map();
          if (!this._dateFmt.has(key)) this._dateFmt.set(key, new Intl.DateTimeFormat(lang, opts));
          out = this._dateFmt.get(key).format(date);
        } catch (_) {
          return null;
        }
        // The page shows capitals when the source did ("APR 2026").
        if (!/[a-z]/.test(str)) out = out.toLocaleUpperCase(lang);
        return out;
      },

      // English 12-hour times ("1:35 AM") in the clock format of the active core dictionary's language ("01:35").
      _translateTime(text) {
        const lang = String(this.pluralLang || "en").replace(/_/g, "-");
        if (!lang || /^en(-|$)/i.test(lang)) return null;
        const m = /^(\d{1,2}):(\d{2})\s?([AP])\.?M\.?$/i.exec(String(text || "").trim());
        if (!m) return null;
        let h = Number(m[1]);
        const min = Number(m[2]);
        if (h < 1 || h > 12 || min > 59) return null;
        if (m[3].toUpperCase() === "P" && h !== 12) h += 12;
        if (m[3].toUpperCase() === "A" && h === 12) h = 0;
        try {
          this._timeFmt = this._timeFmt || new Map();
          if (!this._timeFmt.has(lang)) this._timeFmt.set(lang, new Intl.DateTimeFormat(lang, { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
          return this._timeFmt.get(lang).format(new Date(Date.UTC(2000, 0, 1, h, min)));
        } catch (_) {
          return null;
        }
      },

      _pluralCategory(n) {
        try { return (this._plural || (this._setPluralLang("en"), this._plural)).select(n); } catch (_) { return "other"; }
      },

      loadDictFromStorage() {
        let sourceDict = null;
        let activeLang = "";
        this.loadedPackIds = [];

        try {
          const packs = loadDictionaryPacks();
          const activeIds = loadActivePackIds();

          if (Object.keys(packs).length > 0 && activeIds.length > 0) {
            const normalizedActiveIds = normalizeActivePackIds(packs, activeIds);
            if (JSON.stringify(normalizedActiveIds) !== JSON.stringify(activeIds)) {
              saveActivePackIds(normalizedActiveIds);
            }
            this.loadedPackIds = keepSystemOfGame(packs, normalizedActiveIds, this.gameSystem);
            sourceDict = compileActiveDictionary(packs, this.loadedPackIds);
            for (const id of normalizedActiveIds) {
              const m = packs[id]?.meta;
              if (m && String(m.type) === "core" && m.lang) { activeLang = String(m.lang); break; }
            }
          }
        } catch (_) {}
        this._setPluralLang(activeLang || "en");

        if (!sourceDict) {
          try {
            sourceDict = JSON.parse(localStorage.getItem(KEY_DICT) || "{}");
          } catch (_) {
            sourceDict = {};
          }
        }

        const next = new Map();
        for (const [k, v] of Object.entries(sourceDict)) {
          if (!k || !v) continue;
          next.set(String(k).trim().toLowerCase(), String(v));
        }

        this.dict = next;
        this._compilePatterns(next);
        this._compileScoped(next);
        return next.size;
      },

      // Context-dependent entries: "<text>||path=/roadmap" or "<text>||dialog=roadmap,within=votes". The same English text can
      // then have another translation where the conditions hold. Conditions (all must hold):
      //   path=<prefix>     the page path starts with it            dialog=<text>  the enclosing dialog's title contains it
      //   within=<text>     an ancestor (up to 8 levels) contains it   tag=<name>    the element's tag name
      // Without a matching condition (or without context) the plain entry is used.
      _compileScoped(map) {
        const scoped = new Map();
        for (const [key, tpl] of map) {
          const m = /^(.*?)\|\|((?:[a-z]+=[^,|]+)(?:,[a-z]+=[^,|]+)*)$/.exec(key);
          if (!m) continue;
          const base = m[1].trim();
          if (!base) continue;
          const conds = m[2].split(",").map((c) => { const i = c.indexOf("="); return { kind: c.slice(0, i), value: c.slice(i + 1).trim() }; });
          if (!scoped.has(base)) scoped.set(base, []);
          scoped.get(base).push({ conds, tpl: String(tpl) });
        }
        for (const list of scoped.values()) list.sort((a, b) => b.conds.length - a.conds.length);
        this.scoped = scoped;
      },

      _matchesScope(conds, el) {
        for (const c of conds) {
          if (c.kind === "path") {
            if (!location.pathname.toLowerCase().startsWith(c.value)) return false;
          } else if (c.kind === "dialog") {
            const dlg = el.closest?.('[role="dialog"]');
            const title = dlg ? String(dlg.getAttribute("aria-label") || dlg.querySelector?.("h1,h2,[data-testid*='title'],[data-id*='title']")?.textContent || "").toLowerCase() : "";
            if (!title.includes(c.value)) return false;
          } else if (c.kind === "within") {
            let ok = false, a = el;
            for (let i = 0; i < 8 && a && a !== document.body; i++, a = a.parentElement) {
              if (String(a.textContent || "").slice(0, 800).toLowerCase().includes(c.value)) { ok = true; break; }
            }
            if (!ok) return false;
          } else if (c.kind === "tag") {
            if (String(el.tagName || "").toLowerCase() !== c.value) return false;
          } else {
            return false; // unknown condition: never match
          }
        }
        return true;
      },

      // What a translator needs to write a scoped key for an element.
      contextOf(el) {
        const dlg = el?.closest?.('[role="dialog"]');
        return {
          path: location.pathname,
          dialog: dlg ? String(dlg.getAttribute("aria-label") || dlg.querySelector?.("h1,h2,[data-testid*='title'],[data-id*='title']")?.textContent || "").trim() : null,
          tag: String(el?.tagName || "").toLowerCase(),
          parentText: String(el?.parentElement?.textContent || "").trim().slice(0, 120)
        };
      },

      _compilePatterns(map) {
        const PH = /\{([A-Za-z0-9_]+)\}/g;
        const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
        const pats = [];

        // Plural variants of a pattern: extra keys "<pattern>|one", "<pattern>|few", "<pattern>|other"... The plain pattern
        // stays the fallback (and the only form older script versions use: they never match the "|category" keys).
        const PLURAL_KEY = /\|(zero|one|two|few|many|other)$/;
        // Selector variants: "<pattern>|type=game" is used instead of the pattern when the variable {type} captured "game"
        // (e.g. to agree an article or a gender: "we're working on this {type} now!|type=game").
        const SELECTOR_KEY = /\|([A-Za-z0-9_]+)=([^|]+)$/;
        const selectorsByBase = new Map();
        for (const [key, tpl] of map) {
          const sm = SELECTOR_KEY.exec(key);
          if (!sm || key.includes("||")) continue;
          const base = key.slice(0, -sm[0].length);
          if (!selectorsByBase.has(base)) selectorsByBase.set(base, []);
          selectorsByBase.get(base).push({ name: sm[1].toLowerCase(), value: sm[2].trim().toLowerCase(), tpl: String(tpl) });
        }
        const pluralsByBase = new Map();
        for (const [key, tpl] of map) {
          const pm = PLURAL_KEY.exec(key);
          if (!pm) continue;
          const base = key.slice(0, -pm[0].length);
          if (!pluralsByBase.has(base)) pluralsByBase.set(base, {});
          pluralsByBase.get(base)[pm[1]] = String(tpl);
        }

        for (const [key, tpl] of map) {
          if (key.indexOf("{") === -1) continue;
          if (PLURAL_KEY.test(key) || SELECTOR_KEY.test(key) || key.includes("||")) continue;

          const names = [];
          let source = "";
          let literal = "";
          let last = 0;
          let m;
          PH.lastIndex = 0;
          while ((m = PH.exec(key))) {
            const chunk = key.slice(last, m.index);
            literal += chunk;
            source += esc(chunk) + "(.+?)";
            names.push(m[1].toLowerCase());
            last = m.index + m[0].length;
          }
          if (!names.length) continue;

          const tail = key.slice(last);
          literal += tail;
          source += esc(tail);

          // A pattern with almost no fixed text would match nearly everything.
          if (literal.replace(/\s+/g, "").length < 3) continue;

          try {
            pats.push({
              re: new RegExp("^" + source + "$", "i"),
              names,
              tpl: String(tpl),
              len: literal.length,
              plurals: pluralsByBase.get(key) || null,
              selectors: selectorsByBase.get(key) || null,
              countIdx: names.indexOf("n") !== -1 ? names.indexOf("n") : names.length - 1
            });
          } catch (_) {}
        }

        pats.sort((a, b) => b.len - a.len);
        this.patterns = pats;
      },

      _translateByPattern(trimmed) {
        if (!this.patterns.length || trimmed.length > 300) return null;

        for (const p of this.patterns) {
          const m = p.re.exec(trimmed);
          if (!m) continue;

          let tpl = p.tpl;
          const plain = (i) => String(m[i + 1] || "").replace(/<\/?\d+>/g, "").trim();
          let chosen = false;
          if (p.selectors) {
            for (const sel of p.selectors) {
              const i = p.names.indexOf(sel.name);
              if (i !== -1 && plain(i).toLowerCase() === sel.value) { tpl = sel.tpl; chosen = true; break; }
            }
          }
          if (!chosen && p.plurals) {
            const raw = plain(p.countIdx).replace(/[\s\u00A0,]/g, "");
            if (/^-?\d+(\.\d+)?$/.test(raw)) tpl = p.plurals[this._pluralCategory(Number(raw))] || p.plurals.other || p.tpl;
          }
          return tpl.replace(/\{([A-Za-z0-9_]+)\}/g, (all, name) => {
            const i = p.names.indexOf(name.toLowerCase());
            if (i === -1) return all;
            const captured = m[i + 1];
            const sub = this.dict.get(captured.trim().toLowerCase()) || this._translateDate(captured);
            return sub || captured;
          });
        }
        return null;
      },

      loadUserTextsFromStorage() {
        try {
          const raw = JSON.parse(localStorage.getItem(KEY_USER_TEXTS) || "[]");
          const next = [];
          let changed = false;

          if (Array.isArray(raw)) {
           for (const s of raw) {
              if (typeof s !== "string") continue;
              const k = this._normUserText(s);
              if (!k) continue;
              if (k.length > 200) continue;
              if (this.dict.has(k)) {
                changed = true;
                continue;
              }
             next.push(k);
           }
         }

          if (next.length > this.userTextsMax) {
            next.splice(0, next.length - this.userTextsMax);
          }

          this.userTexts = new Set(next);
          if (changed || this.userTexts.size !== next.length) this.saveUserTextsToStorage();
       } catch (_) {
          this.userTexts = new Set();
        }
        return this.userTexts.size;
      },

      saveUserTextsToStorage() {
       try {
         const arr = Array.from(this.userTexts);
         if (arr.length > this.userTextsMax) {
           arr.splice(0, arr.length - this.userTextsMax);
         }
          localStorage.setItem(KEY_USER_TEXTS, JSON.stringify(arr));
        } catch (_) {}
      },

      _normUserText(s) {
        return String(s || "")
         .replace(/\u00A0/g, " ")
          .replace(/[\u200B-\u200D\uFEFF]/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();
      },

      rememberUserText(value) {
        const key = this._normUserText(value);
        if (!key) return false;

        if (key.length > 200) return false;
        if (!/[a-zàâçéèêëîïôûùüÿñæœ]/i.test(key)) return false;
        if (this.dict.has(key)) return false;

        if (!this.userTexts.has(key)) {
          this.userTexts.add(key);

          if (this.userTexts.size > this.userTextsMax) {
            const arr = Array.from(this.userTexts);
            const keep = arr.slice(Math.max(0, arr.length - this.userTextsMax));
            this.userTexts = new Set(keep);
         }

          this.saveUserTextsToStorage();
        }

        return true;
      },

      // `ctxEl` (optional): the element the text lives in, used by context-dependent entries ("text||path=...").
      translateString(s, ctxEl) {
        const trimmed = s.trim();
        if (!trimmed) return null;
        const key = trimmed.toLowerCase();
        if (ctxEl && this.scoped && this.scoped.size) {
          const list = this.scoped.get(key);
          if (list) for (const c of list) if (this._matchesScope(c.conds, ctxEl)) return s.replace(trimmed, () => c.tpl);
        }
        // Replacer functions below: a plain string would interpret "$&", "$1"... in translations.
        const t = this.dict.get(key);
        if (t) return s.replace(trimmed, () => t);

        // Non-breaking / repeated whitespace (common in rendered UI text).
        if (/\u00A0|\s{2,}/.test(key)) {
          const squashed = key.replace(/[\u00A0\s]+/g, " ");
          const ts = this.dict.get(squashed);
          if (ts) return s.replace(trimmed, () => ts);
        }

        // Trailing punctuation the dictionary key does not carry ("Sign in." -> "sign in").
        const punctuated = trimmed.match(/^(.+?)([:：;.!?…]+)$/);
        if (punctuated) {
          const base = punctuated[1].trim().toLowerCase();
          const baseTranslation = this.dict.get(base);
          if (baseTranslation) return s.replace(trimmed, () => baseTranslation + punctuated[2]);
        }

        const byPattern = this._translateByPattern(trimmed);
        if (byPattern) return s.replace(trimmed, () => byPattern);

        const byDate = this._translateDate(trimmed);
        if (byDate) return s.replace(trimmed, () => byDate);

        const byTime = this._translateTime(trimmed);
        if (byTime) return s.replace(trimmed, () => byTime);

        return null;
      },

      // Our own writes are recognised afterwards by comparing with lastSetText,
      // so the observer does not loop on them.
      setText(node, value) {
        if (node.nodeValue === value) return;
        this.lastSetText.set(node, value);
        node.nodeValue = value;
      },

      _isInEditableText(nodeOrEl) {
        const el = nodeOrEl?.nodeType === 1 ? nodeOrEl : nodeOrEl?.parentElement;
        if (!el || !el.closest) return false;

        return !!el.closest("textarea, [contenteditable], [role='textbox']");
      },

      _getScopeKey(el) {
        const dlg = el.closest?.('[role="dialog"]');
        if (dlg) {
         const title =
            dlg.getAttribute("aria-label") ||
           dlg.querySelector?.("h1,h2,[data-testid*='title'],[data-id*='title']")?.textContent ||
            "";
         return "dlg:" + location.pathname + ":" + String(title).trim().toLowerCase();
       }
       return "page:" + location.pathname;
      },

      // Password fields are never read. A field stays one after a "show password" button turned it into a text field.
      _isPasswordField(f) {
        if (!f || f.tagName !== "INPUT") return false;
        this._passwordFields = this._passwordFields || new WeakSet();
        if (this._passwordFields.has(f)) return true;
        const isPassword =
          (f.getAttribute("type") || "").toLowerCase() === "password" ||
          /passw/i.test([f.getAttribute("autocomplete"), f.getAttribute("name"), f.id].join(" "));
        if (isPassword) this._passwordFields.add(f);
        return isPassword;
      },

      // User name / e-mail of a sign-in form: any input shown together with a password field. Never stored
      // (still known in memory for a few minutes, like any typed text, so the display does not change).
      _isLoginField(f) {
        if (!f || f.tagName !== "INPUT") return false;
        this._loginFields = this._loginFields || new WeakSet();
        if (this._loginFields.has(f)) return true;
        const isLogin =
          (f.getAttribute("type") || "").toLowerCase() === "email" ||
          /\b(username|email)\b/i.test(f.getAttribute("autocomplete") || "") ||
          Array.from((f.form || document).querySelectorAll("input")).some((i) => i.form === f.form && this._isPasswordField(i));
        if (isLogin) this._loginFields.add(f);
        return isLogin;
      },

      _harvestFieldValues(el, scopeKey) {
       const root = el.closest?.('[role="dialog"]') || document.body;

        let bucket = this.recentUserValuesByScopeKey.get(scopeKey);
        if (!bucket) {
          bucket = new Map();
          this.recentUserValuesByScopeKey.set(scopeKey, bucket);
        }

        // This runs for every text node: querying all fields each time was quadratic.
        // Typed values are also captured live by installRecentUserValueTracker().
        const now = Date.now();
        if (now - (this._harvestAt.get(scopeKey) || 0) < 250) return;
        this._harvestAt.set(scopeKey, now);

        if (bucket.size > 500) {
          for (const [k, exp] of bucket) if (exp < now) bucket.delete(k);
        }

        const fields = root.querySelectorAll?.("input, textarea") || [];
        for (const f of fields) {
          if (this._isPasswordField(f)) continue;
        if (f.tagName === "INPUT") {
            const type = (f.getAttribute("type") || "text").toLowerCase();
              if (type && !["text", "search", "email", "url", "tel"].includes(type)) continue;
            }

          const v = String(f.value || "").trim();
          if (!v) continue;
          if (v.length > 200) continue;

          bucket.set(v.toLowerCase(), Date.now() + this.recentUserValuesTTLms);
        }
      },

      _isRecentUserValue(node) {
        const el = node?.parentElement;
        if (!el) return false;

        const raw = (node.nodeValue || "").trim();
        if (!raw) return false;
        if (raw.length > 200) return false;

        const key = this._getScopeKey(el);
        this._harvestFieldValues(el, key);

        const bucket = this.recentUserValuesByScopeKey.get(key);
        if (!bucket) return false;

        const k = raw.toLowerCase();
        // A dictionary key is interface text, even when a field happens to hold the same value
        // (e.g. a default "New Game" in the title field next to a "New Game" heading).
        // Same rule as the stored user texts in rememberUserText().
        if (this.dict.has(k)) return false;
        const exp = bucket.get(k);
        if (!exp) return false;

        if (Date.now() > exp) {
          bucket.delete(k);
          return false;
        }
        return true;
      },

      // The message step of an Alchemy action ("If the above value is greater than...") is posted
      // like a player's message, in the same markup. It is recognized by its whole text being a
      // dictionary key; short keys are left out because a player may type them ("Yes", "Dice roll").
      _isActionMessage(body) {
        const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        let text = "";
        while (walker.nextNode()) {
          const n = walker.currentNode;
          text += this.textOrig.has(n) ? this.textOrig.get(n) : n.nodeValue;
        }
        const key = text.trim().toLowerCase();
        return key.length >= 25 && this.dict.has(key);
      },

      _isInChatUserMessage(nodeOrEl) {
       const el = nodeOrEl?.nodeType === 1 ? nodeOrEl : nodeOrEl?.parentElement;
        if (!el || !el.closest) return false;
        if (!el.closest('[data-testid="virtuoso-item-list"]')) return false;
        // Alchemy 1.45 markup: the text a player typed lives in a selectable, pre-wrapped body
        // (classes "!select-text whitespace-pre-wrap ..."). System lines and dice cards do not.
        const body = el.closest('[class*="whitespace-pre-wrap"][class*="select-text"]');
        if (body) return !this._isActionMessage(body);
        // Older markup.
        const row = el.closest('div[style*="flex-direction: row"][style*="padding-left: 6px"]');
        if (!row) return false;
        if (row.querySelector("img")) return false;
        const txt = (row.textContent || "").toLowerCase();
        if (/\b\d+\s*d\s*\d+\b/.test(txt)) return false;
        if (txt.includes("dice roll") || txt.includes("reroll")) return false;
        return true;
      },

      _isInNotesItem(nodeOrEl) {
        const el = nodeOrEl?.nodeType === 1 ? nodeOrEl : nodeOrEl?.parentElement;
        if (!el || !el.closest) return false;
        const item = el.closest('div[aria-expanded="false"]');
        if (!item) return false;
        // Looked up from the few text areas of the page: searching every ancestor for each text froze pages with many cards.
        const page = item.closest('div[data-id="tab-view-page"]') || document.body;
        for (const area of document.getElementsByTagName("textarea")) {
          if (area.matches('[data-at-orig-placeholder="Entry"], [placeholder="Écrire"]') && page.contains(area)) return true;
        }
        return false;
      },

      // Text-animation components render every character in its own <span> ("W", "e", "l"...),
      // so no single text node holds the phrase. A "letter box" is an element whose children are
      // all single-character spans. We join the letters, translate the whole phrase, put the
      // result in the first span and empty the others (originals stay in textOrig).
      _splitBoxOf(node) {
        const orig = this.textOrig.has(node) ? this.textOrig.get(node) : node.nodeValue;
        if (orig == null || orig.length > 2) return null;

        const span = node.parentElement;
        if (!span || span.childNodes.length !== 1) return null;

        const box = span.parentElement;
        if (!box || box.childNodes.length < 3 || box.childNodes.length > 200) return null;
        return box;
      },

      // Returns true when `box` really is a letter box (handled here), false otherwise.
      _translateSplitGroup(box, node, updateOrig, raw) {
        const letters = [];
        for (const child of box.childNodes) {
          if (child.nodeType !== 1 || child.childNodes.length !== 1 || child.firstChild.nodeType !== 3) return false;
          letters.push(child.firstChild);
        }

        // The app rewrote one letter: that new character is the truth.
        if (updateOrig && this.textOrig.has(node)) this.textOrig.set(node, raw);

        const origs = letters.map((t) => (this.textOrig.has(t) ? this.textOrig.get(t) : t.nodeValue));
        if (origs.some((s) => s == null || s.length > 2)) return false;

        const first = letters[0];
        const protectedText =
          this._isInEditableText(first) || this._isInChatUserMessage(first) || this._isInNotesItem(first);
        const translated = protectedText ? null : this.translateString(origs.join(""), first.parentElement);

        letters.forEach((t, i) => {
          if (translated || this.textOrig.has(t)) {
            this.textOrig.set(t, origs[i]);
            this.touchedText.add(t);
            this.setText(t, translated ? (i === 0 ? translated : "") : origs[i]);
          }
        });
        return true;
      },

      // A sentence made of several pieces (React writes "We're working on this {type} now!" as three adjacent text nodes; a
      // bold word or a link splits it too) is looked up as a whole: text nodes are written as is, each inline element
      // (A, B, SPAN...) holding a single text becomes "<0>...</0>", "<1>...</1>" in order. A dictionary entry then
      // translates the sentence with natural grammar, e.g.
      //   "we're working on this <0>game</0> now!" = "Nous travaillons sur <0>ce jeu</0> !"
      // The translation must keep the tags in the same order; without any tag it replaces the whole text.
      // Returns true when the parent was translated as a phrase.
      _translatePhrase(node, updateOrig, raw) {
        const parent = node.parentElement;
        if (!parent) return false;
        const kids = parent.childNodes;
        if (kids.length < 2 || kids.length > 24) return false;
        const INLINE = this._inlineTags || (this._inlineTags = new Set(["A", "B", "I", "U", "S", "EM", "STRONG", "SPAN", "SMALL", "CODE", "MARK", "ABBR", "SUB", "SUP", "DEL", "INS", "TIME", "LABEL"]));

        const parts = []; // { node, orig, kind: "text" | "elem" }
        let words = 0, elems = 0;
        for (const kid of kids) {
          if (kid.nodeType === 3) {
            const orig = kid === node && updateOrig ? raw : this.textOrig.has(kid) ? this.textOrig.get(kid) : kid.nodeValue;
            if (orig && orig.trim()) words++;
            parts.push({ node: kid, orig: orig || "", kind: "text" });
          } else if (kid.nodeType === 1) {
            if (!INLINE.has(kid.tagName) || kid.childNodes.length !== 1 || kid.firstChild.nodeType !== 3) return false;
            const inner = kid.firstChild;
            const orig = inner === node && updateOrig ? raw : this.textOrig.has(inner) ? this.textOrig.get(inner) : inner.nodeValue;
            parts.push({ node: inner, orig: orig || "", kind: "elem", index: elems++ });
          } else if (kid.nodeType !== 8) {
            return false;
          }
        }
        if (!words || parts.length < 2) return false;

        // The same protections as for a single text node apply to the whole phrase.
        for (const p of parts) {
          if (this._isInEditableText(p.node) || this._isInChatUserMessage(p.node) || this._isInNotesItem(p.node) || this._isRecentUserValue(p.node)) return false;
        }

        const markup = parts.map((p) => (p.kind === "elem" ? `<${p.index}>${p.orig}</${p.index}>` : p.orig)).join("");
        if (markup.length > 400) return false;
        const out = this.translateString(markup, parent);

        let assignment = null;
        if (out && out !== markup) assignment = this._phraseAssignment(parts, out, elems);

        if (!assignment) {
          // Not (or no longer) a phrase: give the pieces back, they are translated one by one.
          if (this._phraseParents.has(parent)) {
            this._phraseParents.delete(parent);
            for (const p of parts) {
              if (this.textOrig.has(p.node) && !(p.node === node && updateOrig)) this.restoreTextNode(p.node);
            }
            for (const p of parts) if (p.node !== node) this._translateNodeOnly(p.node, false, p.node.nodeValue);
          }
          return false;
        }

        this._phraseParents.add(parent);
        for (const p of parts) {
          const value = assignment.get(p.node);
          this.textOrig.set(p.node, p.orig);
          this.touchedText.add(p.node);
          this.setText(p.node, value === undefined ? p.orig : value);
        }
        return true;
      },

      // Maps each text node of the phrase to its new value, or null when the translation cannot be placed.
      _phraseAssignment(parts, out, elems) {
        const tagRe = /<(\d+)>([\s\S]*?)<\/\1>/g;
        const segments = [];
        const inner = [];
        let last = 0, m;
        while ((m = tagRe.exec(out))) {
          segments.push(out.slice(last, m.index));
          if (Number(m[1]) !== inner.length) return null; // tags must come in order 0, 1, 2...
          inner.push(m[2]);
          last = m.index + m[0].length;
        }
        segments.push(out.slice(last));
        const map = new Map();

        if (!inner.length) {
          // No tag: the whole translation goes into the first text node, every other piece is emptied.
          let first = true;
          for (const p of parts) {
            if (p.kind === "text" && first && p.orig.trim()) { map.set(p.node, out); first = false; }
            else map.set(p.node, "");
          }
          return first ? null : map;
        }
        if (inner.length !== elems) return null;

        // runs[j] = the text nodes between element j-1 and element j.
        const runs = [[]];
        for (const p of parts) {
          if (p.kind === "text") runs[runs.length - 1].push(p);
          else runs.push([]);
        }
        for (let j = 0; j < runs.length; j++) {
          const seg = segments[j] ?? "";
          if (!runs[j].length) { if (seg.trim()) return null; continue; }
          runs[j].forEach((p, i) => map.set(p.node, i === 0 ? seg : ""));
        }
        for (const p of parts) if (p.kind === "elem") map.set(p.node, inner[p.index]);
        return map;
      },

      translateTextNode(node, updateOrig = false) {
        const raw = node.nodeValue;
       if (raw == null) return;

        const letterBox = this._splitBoxOf(node);
        if (letterBox && this._translateSplitGroup(letterBox, node, updateOrig, raw)) return;

        if (this._translatePhrase(node, updateOrig, raw)) return;
        this._translateNodeOnly(node, updateOrig, raw);
      },

      _translateNodeOnly(node, updateOrig, raw) {
        if (
         this._isInEditableText(node) ||
          this._isInChatUserMessage(node) ||
          this._isInNotesItem(node) ||
          this._isRecentUserValue(node)
       ) {
          if (this.textOrig.has(node)) {
            // If the app just rewrote the text, that new text is the truth: do not overwrite it
            // with an older stored original.
            if (updateOrig) this.textOrig.set(node, raw);
            else this.restoreTextNode(node);
          }
          return;
        }

        const hadOrig = this.textOrig.has(node);
        const original = hadOrig && !updateOrig ? this.textOrig.get(node) : raw;

        let out = original;
        const norm = this._normUserText(original);
        if (!(norm && this.userTexts.has(norm) && !this.dict.has(norm))) {
          const replaced = this.translateString(original, node.parentElement);
          if (replaced) out = replaced;
        }

        // Only nodes we actually changed are tracked (previously every text node of the
        // page ended up in touchedText).
        if (out !== original || hadOrig) {
          this.textOrig.set(node, original);
          this.touchedText.add(node);
          this.setText(node, out);
        }
      },

      restoreTextNode(node) {
        const original = this.textOrig.get(node);
        if (original != null) this.setText(node, original);
      },

      _attrKey(attr) {
        const camel = attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        return "atOrig" + camel[0].toUpperCase() + camel.slice(1);
      },

      translateAttributes(el) {
        if (!el || !el.getAttribute || !el.dataset) return;

        for (const a of ["title", "aria-label", "placeholder"]) {
          const v = el.getAttribute(a);
          if (!v) continue;

          const dk = this._attrKey(a);
          const written = this.lastSetAttr.get(el);
          const last = written ? written[a] : undefined;
          const stored = el.dataset[dk];

          // Current value differs from what we last wrote (or from the stored original when we
          // never wrote anything): the app changed the attribute, so it is a new original.
          if (stored === undefined || v !== (last !== undefined ? last : stored)) {
            el.dataset[dk] = v;
            this.touchedEls.add(el);
          }

          const original = el.dataset[dk];
          const replaced = this.translateString(original, el);
          const target = replaced ? replaced.trim() : original;

          if (v !== target) el.setAttribute(a, target);

          const w = written || {};
          w[a] = target;
          this.lastSetAttr.set(el, w);
        }
      },

      restoreAttributes(el) {
        for (const a of ["title", "aria-label", "placeholder"]) {
          const dk = this._attrKey(a);
          const original = el.dataset?.[dk];
          if (original != null && el.getAttribute?.(a) !== original) {
            el.setAttribute?.(a, original);
          }
        }
      },

      scanTranslate(root) {
        if (!this.enabled) return;
        if (!root) return;

        // A bare text node has no descendants: a TreeWalker rooted on it never returns it,
        // so text nodes inserted on their own (typical of React) used to be skipped.
        if (root.nodeType === 3) {
          this.translateTextNode(root);
          return;
        }
        if (root.nodeType !== 1 && root.nodeType !== 11) return;

        if (root.nodeType === 1) this.translateAttributes(root);
        root
          .querySelectorAll?.("[title],[aria-label],[placeholder]")
          .forEach((el) => this.translateAttributes(el));

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) this.translateTextNode(n);
      },

      // Forget nodes that left the page so the sets do not grow for the whole session.
      _pruneTouched() {
        for (const t of this.touchedText) if (!t.isConnected) this.touchedText.delete(t);
        for (const el of this.touchedEls) if (!el.isConnected) this.touchedEls.delete(el);
        this._pruneAt = Math.max(2000, (this.touchedText.size + this.touchedEls.size) * 2);
      },

      // Debounced: React can remove thousands of nodes in a burst, prune once afterwards.
      _schedulePrune() {
        if (this._pruneTimer) return;
        this._pruneTimer = setTimeout(() => {
          this._pruneTimer = null;
          this._pruneTouched();
        }, 1000);
      },

      applyTouched() {
        if (!document.body) return;

        this.isApplying = true;
        try {
          this._pruneTouched();
          for (const t of this.touchedText) this.restoreTextNode(t);
          for (const el of this.touchedEls) this.restoreAttributes(el);

          // Full pass: untranslated nodes are no longer tracked, so they must be rescanned
          // to pick up dictionary changes.
          if (this.enabled && this.dict.size > 0) this.scanTranslate(document.body);
        } finally {
          this.isApplying = false;
        }
      },

      scheduleApplyTouched() {
        if (this.applyScheduled) return;
        this.applyScheduled = true;

        setTimeout(() => {
          this.applyScheduled = false;
          this.applyTouched();
        }, 0);
      },

      ensureObserver() {
        if (!this.enabled) return;
        if (this.obs || !document.body) return;

        this.obs = new MutationObserver((mutations) => {
          if (!this.enabled) return;
          if (this.isApplying) return;
          if (this.dict.size === 0) return;

          const addedRoots = new Set();
          let sawRemoval = false;

          for (const m of mutations) {
            if (m.type === "characterData") {
              const t = m.target;
              if (!t.isConnected) continue;

              // Echo of our own write.
              if (this.lastSetText.get(t) === t.nodeValue) continue;

              this.translateTextNode(t, true);
            } else if (m.type === "attributes") {
              // Attributes rewritten by the app (placeholder, title, aria-label).
              if (m.target.isConnected) this.translateAttributes(m.target);
            } else if (m.type === "childList") {
              if (m.removedNodes.length) sawRemoval = true;
              for (const node of m.addedNodes) {
                if (node.isConnected) addedRoots.add(node);
              }
            }
          }

          // Scan each added subtree once, and skip roots already covered by an added ancestor.
          for (const root of addedRoots) {
            let covered = false;
            for (let p = root.parentNode; p; p = p.parentNode) {
              if (addedRoots.has(p)) {
                covered = true;
                break;
              }
            }
            if (!covered) this.scanTranslate(root);
          }

          const tracked = this.touchedText.size + this.touchedEls.size;
          if (tracked > this._pruneAt) this._pruneTouched();
          else if (sawRemoval && tracked > 300) this._schedulePrune();
        });

        this.obs.observe(document.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["title", "aria-label", "placeholder"]
        });
      }
    });

  core.loadDictFromStorage();
  core.loadEnabledFromStorage();
  cleanStoredUserTextsOnce();
  core.loadUserTextsFromStorage();

  // V2 preparation: migrate the current legacy dictionary into the new pack
  // storage without changing the active translation behavior yet.
  ensureDictionaryPackMigration();
  migrateLocalPacksToUserOverrides();

  // Up to 2.3.0 the stored typed texts could include passwords and user names, and nothing tells them apart: start afresh, once.
  function cleanStoredUserTextsOnce() {
    try {
      if (localStorage.getItem(KEY_USER_TEXTS_CLEANED) === "2") return;
      localStorage.removeItem(KEY_USER_TEXTS);
      localStorage.setItem(KEY_USER_TEXTS_CLEANED, "2");
    } catch (_) {}
  }

  function installRecentUserValueTracker() {
    const track = (e) => {
      if (!core || !core.enabled) return;
      const t = e.target;
      if (!t || !t.matches) return;
      if (!t.matches("input, textarea, [contenteditable], [role='textbox']")) return;
      if (core._isPasswordField(t)) return;

      let v = "";
      if (typeof t.value === "string") v = t.value;
      else v = t.textContent || "";

      v  = String(v || "").trim();
      if (!v) return;
      if (v.length > 200) return;

      if (!core._isLoginField(t)) core.rememberUserText(v);

      const scopeKey = core._getScopeKey(t);

      let bucket = core.recentUserValuesByScopeKey.get(scopeKey);
      if (!bucket) {
        bucket = new Map();
        core.recentUserValuesByScopeKey.set(scopeKey, bucket);
      }

      bucket.set(v.toLowerCase(), Date.now() + core.recentUserValuesTTLms);
    };

    document.addEventListener("input", track, true);
    document.addEventListener("change", track, true);
    document.addEventListener("blur", track, true);
    document.addEventListener("compositionend", track, true);
  }

  installRecentUserValueTracker();

  function startCore() {
    if (!core.enabled) return;
    core.ensureObserver();
    if (core.dict.size > 0) core.scanTranslate(document.body);
  }

  if (document.body) startCore();
  else window.addEventListener("DOMContentLoaded", startCore, { once: true });

  // =========================
  // UI / TOOLS
  // =========================
  document.getElementById("alchemy-translate-buttons")?.remove();
  document.getElementById("alchemy-translate-editor")?.remove();

  const css = (...parts) => parts.join("");

  // Classes: styles of the window, see EDITOR_CSS
  function makePillButton(label, className = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = ("at-btn " + className).trim();
    b.textContent = label;
    return b;
  }

  // Look of the window, taken from Alchemy: its fonts (already loaded by the page), gold, cream and white buttons.
  // Alchemy lays out every div as a column: the first rules undo it here.
  const EDITOR_CSS = `
    #alchemy-translate-editor{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:row;align-items:center;justify-content:center;padding:22px;background:rgba(10,11,14,.74);
      font:500 13px/1.4 Nominee,system-ui,sans-serif;color:#fff;letter-spacing:normal;text-align:left}
    #alchemy-translate-editor *{box-sizing:border-box;flex-direction:row}
    #alchemy-translate-editor div{display:block}
    #alchemy-translate-editor [hidden]{display:none!important}
    #alchemy-translate-editor button{margin:0;border:0;font-family:inherit;color:inherit;cursor:pointer}
    #alchemy-translate-editor :is(button,input,textarea):focus-visible{outline:2px solid #fff;outline-offset:2px}
    #alchemy-translate-editor .at-panel{position:relative;display:flex;flex-direction:column;width:600px;max-width:100%;max-height:min(760px,calc(100vh - 44px));border-radius:8px;background:#101217;box-shadow:0 0 0 6px #1f2126,0 24px 80px rgba(0,0,0,.6)}
    #alchemy-translate-editor .at-panel[data-editing]{width:960px;height:calc(100vh - 44px);max-height:820px}
    #alchemy-translate-editor .at-scroll{flex:0 1 auto;min-height:0;overflow-y:auto;border-radius:8px 8px 0 0;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
    #alchemy-translate-editor .at-header{display:flex;flex-direction:column;align-items:center;gap:10px;padding:28px 24px 18px;background:radial-gradient(120% 130% at 50% 0,rgba(47,111,181,.55),rgba(23,25,30,0) 72%)}
    #alchemy-translate-editor .at-logo{display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:14px;background:#2f6fb5}
    #alchemy-translate-editor .at-title{font:700 20px/1.2 NomineeExtended,system-ui,sans-serif}
    #alchemy-translate-editor .at-title small{margin-left:8px;font:500 11px/1 Nominee,system-ui,sans-serif;color:rgba(255,255,255,.45)}
    #alchemy-translate-editor .at-subtitle{color:#c4b998;text-align:center}
    #alchemy-translate-editor .at-actions{display:flex;align-items:center;gap:10px;margin-top:8px}
    #alchemy-translate-editor .at-btn{display:inline-flex;align-items:center;justify-content:center;flex:none;height:36px;padding:0 22px;border-radius:99px;background:rgba(255,255,255,.08);color:#fff;font:900 10px/1 NomineeExtended,system-ui,sans-serif;letter-spacing:.4px;text-transform:uppercase;white-space:nowrap;transition:background .15s}
    #alchemy-translate-editor .at-btn:hover{background:rgba(255,255,255,.16)}
    #alchemy-translate-editor .at-btn.at-main{background:#fff;color:#8a6c3c}
    #alchemy-translate-editor .at-btn.at-main:hover{background:#f0e9da}
    #alchemy-translate-editor .at-btn.at-danger{background:#a8383e}
    #alchemy-translate-editor .at-btn.at-danger:hover{background:#c2454b}
    #alchemy-translate-editor .at-btn:disabled{opacity:.45;cursor:default}
    #alchemy-translate-editor .at-round{display:flex;align-items:center;justify-content:center;flex:none;width:36px;height:36px;padding:0;border-radius:99px;background:rgba(255,255,255,.08);color:#fff}
    #alchemy-translate-editor .at-round:is(:hover,[aria-expanded="true"]){background:rgba(255,255,255,.2)}
    /* Frame and close button as on Alchemy's own windows: 6px ring, hairline fading downwards, disc in a round holder */
    #alchemy-translate-editor .at-panel::after{content:"";position:absolute;inset:-6px;border:1px solid rgba(255,255,255,.14);border-radius:14px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,rgba(255,255,255,.25));mask-image:linear-gradient(#fff,rgba(255,255,255,.25))}
    #alchemy-translate-editor .at-close{position:absolute;top:10px;left:calc(100% + 18px);display:flex;align-items:center;justify-content:center;width:60px;height:60px;padding:6px;border-radius:99px;background:#1a1c21;color:#fff}
    #alchemy-translate-editor .at-close::before{content:"";position:absolute;inset:0;border:1px solid rgba(255,255,255,.14);border-radius:99px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,transparent);mask-image:linear-gradient(#fff,transparent)}
    #alchemy-translate-editor .at-close:hover{background:linear-gradient(rgba(255,255,255,.1) 0 0) content-box,#1a1c21}
    #alchemy-translate-editor .at-close svg{width:24px;height:24px;opacity:.5;transition:opacity .15s}
    #alchemy-translate-editor .at-close:is(:hover,:focus-visible) svg{opacity:1}
    #alchemy-translate-editor .at-rule{display:flex;align-items:center;gap:12px;padding:0 24px;color:#b8935a}
    #alchemy-translate-editor .at-rule::before,#alchemy-translate-editor .at-rule::after{content:"";flex:1;height:1px;background:rgba(184,147,90,.5)}
    #alchemy-translate-editor .at-packs{padding:4px 24px 14px}
    #alchemy-translate-editor .at-cap{display:flex;align-items:center;gap:8px;padding:14px 0 4px;font:700 10px/1.2 NomineeExtended,system-ui,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#c4b998}
    #alchemy-translate-editor .at-section-info{width:15px;height:15px;padding:0;border-radius:99px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.6);font:700 9px/15px Nominee,system-ui,sans-serif;text-align:center;cursor:help}
    #alchemy-translate-editor .at-empty{padding:6px 0;color:rgba(255,255,255,.45)}
    #alchemy-translate-editor .at-pack-row{display:flex;align-items:center;gap:12px;min-height:42px}
    #alchemy-translate-editor .at-pack-row[data-off] .at-name{opacity:.5}
    #alchemy-translate-editor .at-switch{-webkit-appearance:none;appearance:none;flex:none;position:relative;width:36px;height:20px;margin:0;padding:0;border:0;border-radius:99px;background:rgba(255,255,255,.2);cursor:pointer;transition:background .15s}
    #alchemy-translate-editor .at-switch::before{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:99px;background:#fff;transition:transform .15s}
    #alchemy-translate-editor .at-switch:is([aria-checked="true"],:checked){background:#8a6c3c}
    #alchemy-translate-editor .at-switch:is([aria-checked="true"],:checked)::before{transform:translateX(16px)}
    #alchemy-translate-editor .at-name{flex:1;min-width:0;display:flex;flex-direction:column}
    #alchemy-translate-editor .at-name b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}
    #alchemy-translate-editor .at-name small{font-size:11px;color:rgba(255,255,255,.45)}
    #alchemy-translate-editor .at-chip{flex:none;padding:0 9px;border-radius:99px;background:rgba(255,255,255,.08);color:#c4b998;font:700 9px/20px NomineeExtended,system-ui,sans-serif}
    #alchemy-translate-editor .at-pack-update{flex:none;height:24px;padding:0 11px;border-radius:99px;background:#fff;color:#8a6c3c;font:700 11px/1 Nominee,system-ui,sans-serif;white-space:nowrap}
    #alchemy-translate-editor .at-pack-update::before{content:"";display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:99px;background:#df343d}
    #alchemy-translate-editor .at-pack-delete{flex:none;width:24px;height:24px;margin-left:10px!important;padding:0;transition:opacity .15s;border-radius:99px;background:none;color:rgba(255,255,255,.4);font-size:17px;line-height:22px}
    @media (hover:hover){#alchemy-translate-editor .at-pack-row:not(:hover,:focus-within) .at-pack-delete{opacity:0}}
    #alchemy-translate-editor .at-pack-delete:is(:hover,:focus-visible){background:rgba(223,52,61,.2);color:#ff8f94}
    #alchemy-translate-editor :is(.at-menu,.at-tip){position:absolute;z-index:3;border:1px solid rgba(255,255,255,.14);border-radius:12px;background:#22252c;box-shadow:0 14px 40px rgba(0,0,0,.55)}
    #alchemy-translate-editor .at-menu{width:300px;max-width:calc(100% - 16px);padding:6px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
    #alchemy-translate-editor .at-menu .at-cap{padding:10px 10px 4px}
    #alchemy-translate-editor .at-item{display:flex;align-items:center;gap:12px;width:100%;min-height:36px;padding:6px 10px;border-radius:8px;background:none;color:#fff;font:500 13px/1.3 Nominee,system-ui,sans-serif;text-align:left}
    #alchemy-translate-editor .at-item:is(:hover,:focus-visible){background:rgba(255,255,255,.1)}
    #alchemy-translate-editor .at-item span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #alchemy-translate-editor .at-item svg{flex:none;color:#b8935a}
    #alchemy-translate-editor .at-item.at-danger{color:#ff8f94}
    #alchemy-translate-editor .at-item.at-danger svg{color:inherit}
    #alchemy-translate-editor .at-line{height:1px;margin:6px 10px;background:rgba(255,255,255,.1)}
    #alchemy-translate-editor .at-note{padding:8px 10px;color:rgba(255,255,255,.6)}
    #alchemy-translate-editor .at-tip{left:24px;right:24px;padding:10px 12px;font-size:12px;color:#c4b998;pointer-events:none}
    #alchemy-translate-editor .at-body{display:flex;flex-direction:column;flex:1 1 auto;gap:14px;min-height:0;padding:18px 24px}
    #alchemy-translate-editor .at-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px}
    #alchemy-translate-editor .at-bar .at-cap{flex:1 1 auto;padding:0;color:#fff}
    #alchemy-translate-editor .at-bar .at-cap small{font:500 11px/1 Nominee,system-ui,sans-serif;letter-spacing:normal;text-transform:none;color:rgba(255,255,255,.45)}
    #alchemy-translate-editor input[type="search"]{flex:0 1 260px;min-width:140px;height:36px;padding:0 16px;border:2px solid rgba(255,255,255,.1);border-radius:99px;background:rgba(0,0,0,.14);color:#c4b998;font:500 13px/1 Nominee,system-ui,sans-serif}
    #alchemy-translate-editor .at-hint{color:#c4b998}
    #alchemy-translate-textarea{flex:1 1 auto;width:100%;min-height:120px;padding:12px 14px;border:2px solid rgba(255,255,255,.1);border-radius:8px;background:rgba(0,0,0,.25);color:#eee;font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;resize:none;overflow:auto}
    #alchemy-translate-editor :is(input[type="search"],#alchemy-translate-textarea):focus{outline:none;border-color:#8a6c3c}
    #alchemy-translate-editor .at-footer{display:flex;flex-wrap:wrap;gap:10px;flex:none;padding:14px 24px;border-top:1px solid rgba(255,255,255,.08)}
    #alchemy-translate-editor .at-footer .at-btn{flex:1 1 0}
    #alchemy-translate-editor .at-unsaved{flex:1 0 100%;text-align:center;font-size:12px;color:#e6c88f}
    #alchemy-translate-editor .at-unsaved:empty{display:none}
    #alchemy-translate-editor [data-editing] .at-footer{justify-content:flex-end;align-items:center}
    #alchemy-translate-editor [data-editing] .at-footer .at-btn{flex:0 0 160px}
    #alchemy-translate-editor [data-editing] .at-unsaved{flex:1 1 auto;text-align:left}
    #a-translator-confirm-dialog{position:absolute;inset:0;z-index:5;border-radius:8px;background:rgba(10,11,14,.6);backdrop-filter:blur(3px)}
    #alchemy-translate-editor #a-translator-confirm-dialog{display:flex;align-items:center;justify-content:center;padding:16px}
    #alchemy-translate-editor .at-box{width:400px;max-width:100%;max-height:100%;overflow-y:auto;padding:22px;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:#22252c;box-shadow:0 18px 50px rgba(0,0,0,.55)}
    #alchemy-translate-editor .at-box-title{font:700 15px/1.3 NomineeExtended,system-ui,sans-serif}
    #alchemy-translate-editor .at-box-text{margin:10px 0 20px;color:#c4b998;white-space:pre-line;overflow-wrap:anywhere}
    #alchemy-translate-editor .at-box-actions{display:flex;flex-wrap:wrap;gap:10px}
    #alchemy-translate-editor .at-box-actions .at-btn{flex:1 1 0}
    @media (max-width:780px){
      #alchemy-translate-editor .at-close{top:8px;left:auto;right:8px;width:44px;height:44px;padding:4px;z-index:1}
      #alchemy-translate-editor [data-editing] .at-footer .at-btn{flex:1 1 0}
      #alchemy-translate-editor [data-editing] .at-unsaved{flex:1 0 100%}
    }
    @media (max-width:1140px){
      #alchemy-translate-editor [data-editing] .at-close{display:none}
    }
  `;

  function attachTooltip(target, text, position = "top") {
    const tip = document.createElement("div");
    tip.textContent = text;

    tip.style.cssText = css(
      "position:fixed;",
      "padding:6px 8px;",
      "border-radius:10px;",
      "background:rgba(18,18,20,.92);",
      "border:1px solid rgba(255,255,255,.12);",
      "color:rgba(255,255,255,.92);",
      "font:500 12px/1.3 Nominee,system-ui,sans-serif;",
      "width:max-content;",
      "max-width:min(300px, calc(100vw - 48px));",
      "white-space:normal;",
      "box-shadow:0 10px 30px rgba(0,0,0,.45);",
      "backdrop-filter: blur(8px);",
      "pointer-events:none;",
      "opacity:0;",
      "visibility:hidden;",
      "transition:opacity .12s ease, transform .12s ease;",
      "z-index:2147483647;"
    );

    const place = () => {
      const rect = target.getBoundingClientRect();
      const margin = 12;
      const gap = 10;

      tip.style.left = "0";
      tip.style.top = "0";
      tip.style.transform = "none";

      const tipRect = tip.getBoundingClientRect();
      let left = rect.left + rect.width / 2 - tipRect.width / 2;
      let top = rect.bottom + gap;

      if (position === "top") {
        top = rect.top - tipRect.height - gap;
      } else if (position === "right") {
        left = rect.right + gap;
        top = rect.top + rect.height / 2 - tipRect.height / 2;
      } else if (position === "panel-right") {
        const panelRect =
          target.closest?.("#alchemy-translate-editor > div")?.getBoundingClientRect() ||
          target.closest?.("#alchemy-translate-editor")?.getBoundingClientRect() ||
          rect;
        left = panelRect.right + gap;
        if (left + tipRect.width + margin > window.innerWidth) {
          left = panelRect.left - tipRect.width - gap;
        }
        top = rect.top + rect.height / 2 - tipRect.height / 2;
      }

      left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));
      top = Math.max(margin, Math.min(top, window.innerHeight - tipRect.height - margin));
      tip.style.left = left + "px";
      tip.style.top = top + "px";
    };

    const show = () => {
      if (!tip.parentElement) document.documentElement.appendChild(tip);
      tip.style.visibility = "visible";
      tip.style.opacity = "1";
      window.addEventListener("resize", place);
      place();
    };

    const hide = () => {
      tip.style.opacity = "0";
      tip.style.visibility = "hidden";
      tip.remove();
      window.removeEventListener("resize", place);
    };

    const computed = window.getComputedStyle(target).position;
    if (computed === "static") target.style.position = "relative";

    target.addEventListener("mouseenter", show);
    target.addEventListener("mouseleave", hide);
    target.addEventListener("focus", show);
    target.addEventListener("blur", hide);
  }

  function loadDictionary() {
    try {
      return JSON.parse(localStorage.getItem(KEY_DICT) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveDictionary(obj) {
    localStorage.setItem(KEY_DICT, JSON.stringify(obj || {}));
  }

  function loadMeta() {
  try {
    const old = localStorage.getItem(KEY_META_LEGACY);
    const cur = localStorage.getItem(KEY_DICT_META);

    if (old && !cur) {
      localStorage.setItem(KEY_DICT_META, old);
      localStorage.removeItem(KEY_META_LEGACY);
    }

    const raw = JSON.parse(localStorage.getItem(KEY_DICT_META) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return raw;
  } catch (_) {
    return {};
  }
}


  function saveMeta(meta) {
  try {
    localStorage.setItem(KEY_DICT_META, JSON.stringify(meta || {}));
  } catch (_) {}
}

  function loadDictionaryPacks() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_DICT_PACKS) || "{}");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      return raw;
    } catch (_) {
      return {};
    }
  }

  function saveDictionaryPacks(packs) {
    try {
      localStorage.setItem(KEY_DICT_PACKS, JSON.stringify(packs || {}));
    } catch (_) {}
  }

  function loadActivePackIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_ACTIVE_PACK_IDS) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.map((id) => String(id || "").trim()).filter(Boolean);
    } catch (_) {
      return [];
    }
  }

  function saveActivePackIds(ids) {
    try {
      const cleaned = Array.isArray(ids)
        ? ids.map((id) => String(id || "").trim()).filter(Boolean)
        : [];
      localStorage.setItem(KEY_ACTIVE_PACK_IDS, JSON.stringify(cleaned));
    } catch (_) {}
  }

  function loadLastStacks() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_LAST_STACKS) || "{}");
      return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    } catch (_) {
      return {};
    }
  }

  function saveLastStacks(stacks) {
    try { localStorage.setItem(KEY_LAST_STACKS, JSON.stringify(stacks || {})); } catch (_) {}
  }

  function buildLegacyDictionaryPack() {
    const entries = loadDictionary();
    const meta = loadMeta();
    const count = Object.keys(entries).length;

    if (count === 0) return null;

    return {
      meta: {
        id: meta.id || "legacy-local",
        name: meta.name || "Legacy local dictionary",
        lang: meta.lang || "und",
        type: meta.type || "core",
        dictVersion: meta.dictVersion || "0",
        scriptVersion: meta.scriptVersion || SCRIPT_VERSION,
        source: meta.source || "legacy",
        sourceLabel: meta.sourceLabel || "Legacy local storage",
        sourceUrl: meta.sourceUrl || "",
        importedAt: meta.importedAt || null,
        migratedAt: new Date().toISOString()
      },
      entries
    };
  }

  function ensureDictionaryPackMigration() {
    const packs = loadDictionaryPacks();
    const activeIds = loadActivePackIds();

    if (Object.keys(packs).length > 0 || activeIds.length > 0) {
      return { packs, activeIds };
    }

    const legacyPack = buildLegacyDictionaryPack();
    if (!legacyPack) return { packs: {}, activeIds: [] };

    const id = String(legacyPack.meta.id || "legacy-local").trim() || "legacy-local";
    const nextPacks = { [id]: legacyPack };
    const nextActiveIds = [id];

    saveDictionaryPacks(nextPacks);
    saveActivePackIds(nextActiveIds);

    console.log("[A-Translator] migrated legacy dictionary to dictionary packs:", id);
    return { packs: nextPacks, activeIds: nextActiveIds };
  }

  function migrateLocalPacksToUserOverrides() {
    const packs = loadDictionaryPacks();
    const activeIds = loadActivePackIds();
    const activeSet = new Set(activeIds);
    let changed = false;

    for (const [id, pack] of Object.entries(packs)) {
      if (!pack || typeof pack !== "object") continue;

      const meta = pack.meta && typeof pack.meta === "object" ? pack.meta : {};
      const source = String(meta.source || "").trim().toLowerCase();
      const type = String(meta.type || "").trim().toLowerCase();
      const lang = String(meta.lang || "und").trim().toLowerCase() || "und";

      const shouldMigrate =
        source === "local" &&
        (id.endsWith("-local") || String(meta.id || "").endsWith("-local"));

      if (!shouldMigrate) continue;

      const nextId = lang !== "und" ? `${lang}-user` : "user-overrides";

      packs[nextId] = {
        meta: {
          ...meta,
          id: nextId,
          name: meta.name || "User overrides",
          lang,
          type: "user",
          source: "user",
          sourceLabel: "User overrides",
          migratedFrom: id,
          migratedAt: new Date().toISOString()
        },
        entries: pack.entries || {}
      };

      delete packs[id];
      activeSet.delete(id);
      activeSet.add(nextId);
      changed = true;
    }

    for (const [id, pack] of Object.entries(packs)) {
      if (String(pack?.meta?.type || "").toLowerCase() === "user") {
        activeSet.add(id);
      }
    }

    if (changed) {
      saveDictionaryPacks(packs);
      saveActivePackIds(Array.from(activeSet));
      console.log("[A-Translator] migrated local packs to user overrides");
    }
  }

  function compileActiveDictionary(packs = loadDictionaryPacks(), activeIds = loadActivePackIds()) {
    const compiled = {};

    for (const id of activeIds) {
      const pack = packs[id];
      if (!pack || !pack.entries || typeof pack.entries !== "object" || Array.isArray(pack.entries)) continue;

      for (const key of getRemovedKeys(pack)) delete compiled[key];

      for (const [k, v] of Object.entries(pack.entries)) {
        const src = String(k || "").trim().toLowerCase();
        const dst = String(v || "").trim();
        if (!src || !dst) continue;
        compiled[src] = dst;
      }
    }

    return compiled;
  }

  // Entries of the other dictionaries that the user deleted in the editor (kept in the personal edits).
  function getRemovedKeys(pack) {
    const removed = pack?.meta?.removed;
    return getDictionaryPackType(pack) === "user" && Array.isArray(removed) ? removed.map(String) : [];
  }

  function getDictionaryPackType(pack) {
    return String(pack?.meta?.type || "custom").trim().toLowerCase();
  }

  // Some dictionaries do not use Alchemy's own key for their system.
  const SYSTEM_KEY_ALIASES = { dd5: "5e", dnd5e: "5e" };

  function getDictionaryPackSystem(pack) {
    const key = String(pack?.meta?.system || "").trim().toLowerCase();
    return SYSTEM_KEY_ALIASES[key] || key;
  }

  // Inside a game or universe, only the dictionary of its system is kept: none for a homebrew system or a system without
  // dictionary. A dictionary that names no system always applies, and so does everything when the system could not be read
  // (after a change in Alchemy, a Dragonbane game must not lose its dictionary).
  function keepSystemOfGame(packs, activeIds, gameSystem) {
    if (!gameSystem) return activeIds;
    const systemOf = (id) => (getDictionaryPackType(packs[id]) === "system" ? getDictionaryPackSystem(packs[id]) : "");
    return activeIds.filter((id) => !systemOf(id) || systemOf(id) === gameSystem);
  }

  function getDictionaryPackLang(pack) {
    return String(pack?.meta?.lang || "und").trim().toLowerCase() || "und";
  }

  function normalizeActivePackIds(packs, desiredIds, preferredLang = "") {
    const safePacks = packs && typeof packs === "object" && !Array.isArray(packs) ? packs : {};
    const desired = Array.isArray(desiredIds)
      ? desiredIds.map((id) => String(id || "").trim()).filter(Boolean)
      : [];

    const desiredSet = new Set(desired);
    let activeLang = String(preferredLang || "").trim().toLowerCase();

    if (!activeLang) {
      for (const id of desired) {
        const pack = safePacks[id];
        if (!pack) continue;
        if (getDictionaryPackType(pack) === "core") {
          activeLang = getDictionaryPackLang(pack);
          break;
        }
      }
    }

    if (!activeLang) {
      for (const id of desired) {
        const pack = safePacks[id];
        if (!pack) continue;
        activeLang = getDictionaryPackLang(pack);
        break;
      }
    }

    if (!activeLang) activeLang = "und";

    const active = [];
    const add = (id) => {
      if (!id || active.includes(id)) return;
      const pack = safePacks[id];
      if (!pack) return;
      if (getDictionaryPackLang(pack) !== activeLang) return;
      active.push(id);
    };

    const desiredCoreId = desired.find((id) => {
      const pack = safePacks[id];
      return pack && getDictionaryPackType(pack) === "core" && getDictionaryPackLang(pack) === activeLang;
    });

    const fallbackCoreId = Object.keys(safePacks).find((id) => {
      const pack = safePacks[id];
      return pack && getDictionaryPackType(pack) === "core" && getDictionaryPackLang(pack) === activeLang;
    });

    add(desiredCoreId || fallbackCoreId);

    for (const id of desired) {
      const pack = safePacks[id];
      if (!pack) continue;
      const type = getDictionaryPackType(pack);
      if (type === "core" || type === "user") continue;
      add(id);
    }

    for (const [id, pack] of Object.entries(safePacks)) {
      if (!pack) continue;
      if (getDictionaryPackType(pack) !== "user") continue;
      if (getDictionaryPackLang(pack) !== activeLang) continue;
      if (desiredSet.has(id)) add(id);
    }

    return active;
  }

  function saveDictionaryPackOnly(meta, entries) {
    const safeMeta = meta && typeof meta === "object" ? { ...meta } : {};
    const safeEntries = entries && typeof entries === "object" && !Array.isArray(entries) ? entries : {};

    const lang = String(safeMeta.lang || "und").trim().toLowerCase() || "und";
    const type = String(safeMeta.type || "core").trim().toLowerCase() || "core";
    const fallbackId = lang && lang !== "und" ? lang + "-" + type : "legacy-local";
    const id = String(safeMeta.id || fallbackId).trim() || fallbackId;

    const pack = {
      meta: {
        ...safeMeta,
        id,
        name: safeMeta.name || safeMeta.label || "Local dictionary",
        lang,
        type,
        dictVersion: safeMeta.dictVersion || "0",
        scriptVersion: safeMeta.scriptVersion || SCRIPT_VERSION,
        updatedAt: new Date().toISOString()
      },
      entries: safeEntries
    };

    const packs = loadDictionaryPacks();
    packs[id] = pack;
    saveDictionaryPacks(packs);

    return pack;
  }

  function saveCurrentDictionaryAsActivePack(meta, entries) {
    const safeMeta = meta && typeof meta === "object" ? { ...meta } : {};
    const safeEntries = entries && typeof entries === "object" && !Array.isArray(entries) ? entries : {};

    const lang = String(safeMeta.lang || "und").trim().toLowerCase() || "und";
    const fallbackId = lang && lang !== "und" ? lang + "-core" : "legacy-local";
    const id = String(safeMeta.id || fallbackId).trim() || fallbackId;

    const pack = {
      meta: {
        ...safeMeta,
        id,
        name: safeMeta.name || safeMeta.label || "Local dictionary",
        lang,
        type: safeMeta.type || "core",
        dictVersion: safeMeta.dictVersion || "0",
        scriptVersion: safeMeta.scriptVersion || SCRIPT_VERSION,
        updatedAt: new Date().toISOString()
      },
      entries: safeEntries
    };

    const packs = loadDictionaryPacks();
    packs[id] = pack;

    const savedType = String(pack.meta.type || "core").trim().toLowerCase();
    const savedLang = String(pack.meta.lang || "und").trim().toLowerCase();
    const previousActiveIds = loadActivePackIds();
    const desiredActiveIds = savedType === "core"
      ? [id, ...previousActiveIds]
      : [...previousActiveIds, id];

    saveDictionaryPacks(packs);
    saveActivePackIds(normalizeActivePackIds(packs, desiredActiveIds, savedLang));

    return pack;
  }

  function loadEnabledFlag() {
    try {
      const v = localStorage.getItem(KEY_ENABLED);
      if (v === null) return true;
      return v === "1" || v === "true";
    } catch (_) {
      return true;
    }
  }

  // Dictionaries published on GitHub, as seen at the last check: { at: time, dictionaries: [{ id, url, label, dictVersion }] }.
  const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
  const UPDATE_CHECK_RETRY_MS = 60 * 60 * 1000;

  function loadUpdateCheck() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY_UPDATE_CHECK) || "{}");
      return { at: Number(raw?.at) || 0, dictionaries: Array.isArray(raw?.dictionaries) ? raw.dictionaries : [] };
    } catch (_) {
      return { at: 0, dictionaries: [] };
    }
  }

  function saveUpdateCheck(at, dictionaries) {
    try {
      const known = dictionaries.map(({ id, url, label, dictVersion }) => ({ id, url, label, dictVersion }));
      localStorage.setItem(KEY_UPDATE_CHECK, JSON.stringify({ at, dictionaries: known }));
    } catch (_) {}
  }

  function findPublishedDictionary(meta, dictionaries) {
    return dictionaries.find((dict) => dict.id === meta.id || (meta.sourceUrl && dict.url === meta.sourceUrl));
  }

  // Active languages and systems that have a newer version on GitHub: Map(pack id -> published dictionary).
  // A file imported by hand counts too when it is an older version of a published dictionary (same id).
  function findDictionaryUpdates(packs, activeIds, dictionaries) {
    const updates = new Map();
    for (const id of activeIds || []) {
      const pack = packs?.[id];
      const type = getDictionaryPackType(pack);
      if (type !== "core" && type !== "system") continue;
      const meta = pack?.meta && typeof pack.meta === "object" ? pack.meta : {};
      const source = String(meta.source || "").toLowerCase();
      const localWithVersion = source === "local" && compareDictionaryVersions(String(meta.dictVersion || "0"), "0") > 0;
      if ((source !== "github" && !localWithVersion) || !meta.id) continue;

      const remote = findPublishedDictionary(meta, dictionaries);
      if (remote && compareDictionaryVersions(String(remote.dictVersion || "0"), String(meta.dictVersion || "0")) > 0) {
        updates.set(id, remote);
      }
    }
    return updates;
  }

  // At most 4 checks a day, shared by every Alchemy tab. After a failure, the next try is one hour later.
  async function checkDictionaryUpdates() {
    const last = loadUpdateCheck();
    const now = Date.now();
    if (last.at <= now && now - last.at < UPDATE_CHECK_INTERVAL_MS) return;
    if (loadActivePackIds().length === 0) return;

    saveUpdateCheck(now - UPDATE_CHECK_INTERVAL_MS + UPDATE_CHECK_RETRY_MS, last.dictionaries);
    try {
      saveUpdateCheck(now, await listGithubDictionaries());
    } catch (e) {
      console.warn("[A-Translator] Update check failed", e);
    }
  }

  function applyTranslations() {
    core.loadDictFromStorage();
    core.loadEnabledFromStorage();

    if (!core.enabled) {
      core.scheduleApplyTouched();
      return;
    }

    core.ensureObserver();
    core.scheduleApplyTouched();

    if (core.dict.size > 0 && document.body) {
      setTimeout(() => {
        if (!core.enabled) return;
        core.scanTranslate(document.body);
      }, 0);
    }
  }

  function toggleCore(on) {
    core.setEnabled(!!on);
  }

  function inspectPageText(keys = []) {
    const requestedKeys = Array.isArray(keys) ? keys : [];
    const normalizedKeys = requestedKeys
      .map((key) => core._normUserText(key))
      .filter(Boolean);
    const wanted = new Set(normalizedKeys);
    const results = [];

    if (!document.body || wanted.size === 0) return results;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;

    while ((node = walker.nextNode())) {
      const raw = node.nodeValue || "";
      const norm = core._normUserText(raw);
      if (!wanted.has(norm)) continue;

      const el = node.parentElement;
      results.push({
        text: raw,
        normalized: norm,
        translation: core.translateString(raw),
        storedOriginal: core.textOrig.get(node) || null,
        userTextProtected: core.userTexts.has(norm) && !core.dict.has(norm),
        dictionaryKey: core.dict.has(norm),
        inEditableText: core._isInEditableText(node),
        inChatUserMessage: core._isInChatUserMessage(node),
        inNotesItem: core._isInNotesItem(node),
        recentUserValue: core._isRecentUserValue(node),
        parent: el
          ? {
              tag: el.tagName,
              id: el.id || "",
              className: String(el.className || "").slice(0, 180),
              role: el.getAttribute?.("role") || "",
              ariaLabel: el.getAttribute?.("aria-label") || ""
            }
          : null
      });

      if (results.length >= 50) break;
    }

    return results;
  }

  function findPotentialTranslations(root = document.body) {
    const found = new Map();
    const ignoredAncestorSelector = [
      "#alchemy-translate-editor",
      "#bm-apps",
      "script",
      "style",
      "noscript",
      "template",
      "svg",
      "canvas",
      "[hidden]",
      "[aria-hidden='true']"
    ].join(",");

    const addCandidate = (raw, el, source) => {
      const text = String(raw || "")
        .replace(/\u00A0/g, " ")
        .replace(/[\u200B-\u200D\uFEFF]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const normalized = core._normUserText(text);

      if (!text || !normalized || text.length < 2 || text.length > 160) return;
      if (!/[a-zàâçéèêëîïôûùüÿñæœ]/i.test(text)) return;
      if (/[\r\n=]/.test(text)) return;
      if (/^(?:https?:\/\/|www\.|mailto:)/i.test(text)) return;
      if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(text)) return;
      if (core.dict.has(normalized) || core.translateString(text)) return;
      if (core.userTexts.has(normalized)) return;
      if (!el || !el.isConnected || el.closest?.(ignoredAncestorSelector)) return;
      if (core._isInEditableText(el) || core._isInChatUserMessage(el) || core._isInNotesItem(el)) return;

      const style = window.getComputedStyle?.(el);
      if (style && (style.display === "none" || style.visibility === "hidden")) return;

      const current = found.get(normalized);
      if (current) {
        current.occurrences += 1;
        if (!current.sources.includes(source)) current.sources.push(source);
        return;
      }

      found.set(normalized, {
        text,
        normalized,
        occurrences: 1,
        sources: [source]
      });
    };

    if (!root) return [];

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (!el) continue;
      const original = core.textOrig.get(node) ?? node.nodeValue;
      addCandidate(original, el, "text");
    }

    const elements = [];
    if (root.nodeType === 1) elements.push(root);
    root.querySelectorAll?.("[title], [aria-label], [placeholder]").forEach((el) => elements.push(el));

    for (const el of elements) {
      for (const attr of ["title", "aria-label", "placeholder"]) {
        if (!el.hasAttribute?.(attr)) continue;
        const original = el.dataset?.[core._attrKey(attr)] || el.getAttribute(attr);
        addCandidate(original, el, attr);
      }
    }

    return Array.from(found.values()).sort((a, b) =>
      a.text.localeCompare(b.text, undefined, { sensitivity: "base" })
    );
  }

  // The system of the open game or universe is only known by the page's React components (props "system", "game" and
  // "universe"). Read only; anything unexpected (after an Alchemy update for instance) gives "", i.e. all dictionaries.
  function findGameSystem() {
    try {
      const page = /^\/(game|universe)\/([a-z0-9]+)/i.exec(location.pathname);
      if (!page) return "";
      const [, kind, id] = page;

      const root = [document.getElementById("root"), ...(document.body?.children || [])].find(
        (el) => el && Object.keys(el).some((k) => k.startsWith("__reactContainer$"))
      );
      if (!root) return "";
      const container = root[Object.keys(root).find((k) => k.startsWith("__reactContainer$"))];
      const keyOf = (system) => {
        const key = typeof system?.key === "function" ? system.key() : system?.key;
        return typeof key === "string" ? key.trim().toLowerCase() : "";
      };

      const stack = [container.stateNode?.current || container];
      for (let n = 0; stack.length && n < 50000; n++) {
        const fiber = stack.pop();
        const props = fiber.memoizedProps;
        if (props && typeof props === "object") {
          let key = "";
          if (kind === "game") {
            key = props.game?._id === id ? keyOf(props.game.system) : keyOf(props.system);
          } else {
            const universe = [props.universe, props.value?.universe].find((u) => u?._id === id);
            if (typeof universe?.systemKey === "string") key = universe.systemKey.trim().toLowerCase();
          }
          if (key) return key;
        }
        if (fiber.sibling) stack.push(fiber.sibling);
        if (fiber.child) stack.push(fiber.child);
      }
    } catch (_) {}
    return "";
  }

  // Follows the page changes. The system appears a moment after the page: look often at first, then rarely.
  function watchGameSystem() {
    let pageKey = "";
    let known = false;
    let tries = 0;

    const check = () => {
      const page = /^\/(?:game|universe)\/[a-z0-9]+/i.exec(location.pathname);
      const nextKey = page ? page[0] : "";
      if (nextKey !== pageKey) {
        pageKey = nextKey;
        known = false;
        tries = 0;
      }
      if (known) return;
      if (!pageKey) {
        setGameSystem("");
        known = true;
        return;
      }

      tries++;
      if (tries > 80 && tries % 20 !== 0) return;
      const system = findGameSystem();
      if (system || tries >= 20) setGameSystem(system);
      known = !!system;
    };

    check();
    setInterval(check, 250);
  }

  function setGameSystem(system) {
    if (system === core.gameSystem) return;
    core.gameSystem = system;

    const packs = loadDictionaryPacks();
    const nextIds = keepSystemOfGame(packs, normalizeActivePackIds(packs, loadActivePackIds()), system);
    if (JSON.stringify(nextIds) === JSON.stringify(core.loadedPackIds)) return;

    core.loadDictFromStorage();
    if (core.enabled) core.scheduleApplyTouched();
  }

  function getDebugState(keys = []) {
    const packs = loadDictionaryPacks();
    const activeIds = loadActivePackIds();
    const normalizedActiveIds = normalizeActivePackIds(packs, activeIds);
    const compiled = compileActiveDictionary(packs, normalizedActiveIds);
    const requestedKeys = Array.isArray(keys) ? keys : [];

    return {
      enabled: core.enabled,
      gameSystem: core.gameSystem,
      loadedPackIds: core.loadedPackIds,
      activeIds,
      normalizedActiveIds,
      storedPackIds: Object.keys(packs),
      packSummary: Object.fromEntries(
        Object.entries(packs).map(([id, pack]) => [
          id,
          {
            type: getDictionaryPackType(pack),
            lang: getDictionaryPackLang(pack),
            entries: Object.keys(pack?.entries || {}).length
          }
        ])
      ),
      compiledEntries: Object.keys(compiled).length,
      requested: Object.fromEntries(
        requestedKeys.map((key) => {
          const normalized = String(key || "").trim().toLowerCase();
          return [key, compiled[normalized] || null];
        })
      ),
      userTextHits: Object.fromEntries(
        requestedKeys.map((key) => {
          const normalized = core._normUserText(key);
          return [key, normalized ? core.userTexts.has(normalized) : false];
        })
      ),
      translated: Object.fromEntries(
        requestedKeys.map((key) => [key, core.translateString(String(key || ""))])
      )
    };
  }

  function exportDict(entriesOverride = null, metaOverride = null) {
  const entries =
    entriesOverride && typeof entriesOverride === "object" && !Array.isArray(entriesOverride)
      ? entriesOverride
      : loadDictionary();
  const meta =
    metaOverride && typeof metaOverride === "object" && !Array.isArray(metaOverride)
      ? metaOverride
      : loadMeta();

  const lang = String(meta.lang || "und").trim().toLowerCase();
  const dictVersion = String(meta.dictVersion || "0").trim();

  const payload = {
    meta: {
      lang,
      dictVersion,
      scriptVersion: SCRIPT_VERSION,
      exportedAt: new Date().toISOString()
    },
    entries
  };

  const json = JSON.stringify(payload, null, 2);

  // Nom de fichier : langue + version du dictionnaire
  const safeLang = lang.replace(/[^a-z0-9-]/g, "") || "undefined";
  const safeVer = dictVersion.replace(/[^0-9A-Za-z._-]/g, "") || "0";
  const filename = `${safeLang}-dict-v${safeVer}.json`;

  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

  function importDictFromJsonText(jsonText, mode = "replace") {
    mode = mode === "merge" ? "merge" : "replace";

    let data;
    try {
      data = JSON.parse(String(jsonText || "").trim());
    } catch (e) {
      console.error("[A-Translator] Import: invalid JSON", e);
      return { ok: false, error: "Invalid JSON" };
    }

    let importedMeta = null;
    if (data && typeof data === "object" && !Array.isArray(data) && data.entries && typeof data.entries === "object") {
      importedMeta = (data.meta && typeof data.meta === "object") ? data.meta : null;
      data = data.entries;
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      console.error("[A-Translator] Import: JSON must be an object");
      return { ok: false, error: "JSON must be an object" };
    }

    const cleaned = {};
    for (const [k, v] of Object.entries(data)) {
      const src = String(k || "").trim().toLowerCase();
      const dst = String(v || "").trim();
      if (!src || !dst) continue;
      cleaned[src] = dst;
    }

    const current = loadDictionary();

    let addedCount = 0;
    if (mode === "merge") {
      for (const k of Object.keys(cleaned)) {
        if (!Object.prototype.hasOwnProperty.call(current, k)) addedCount++;
      }
    } else {
      addedCount = Object.keys(cleaned).length;
    }

    const next = mode === "merge" ? { ...current, ...cleaned } : cleaned;

    if (importedMeta) {
      const prev = loadMeta();

      const lang = String(importedMeta.lang || prev.lang || "und").trim().toLowerCase();
      const dictVersion = String(importedMeta.dictVersion || prev.dictVersion || "0").trim();

      saveMeta({
        ...prev,
        lang,
        dictVersion
      });
    }

    saveDictionary(next);
    applyTranslations();

    console.log("[A-Translator] Import OK:", addedCount, "added entries (mode:", mode + ")");
    return { ok: true, count: addedCount, mode };
  }

  async function importDictFromGithubUrl(url, sourceInfo = null) {
    const candidates = [String(url || "").trim()].filter(Boolean);

    const version = String(sourceInfo?.dictVersion || "").trim();
    if (version && url) {
      const versionedUrl = String(url).replace(/-v[^/]*\.json$/i, "-v" + version + ".json");
      if (versionedUrl && !candidates.includes(versionedUrl)) candidates.push(versionedUrl);
    }

    let response = null;
    let usedUrl = "";
    let lastStatus = "";

    for (const candidate of candidates) {
      response = await fetch(candidate, { cache: "no-store" });
      usedUrl = candidate;

      if (response.ok) break;
      lastStatus = String(response.status);
      response = null;
    }

    if (!response || !response.ok) {
      throw new Error("GitHub import failed: HTTP " + (lastStatus || "unknown") + " — " + candidates.join(" | "));
    }

    const text = await response.text();
    const result = importDictFromJsonText(text, "replace");

    if (result && result.ok !== false && sourceInfo) {
      const previousMeta = loadMeta();
      saveMeta({
        ...previousMeta,
        id: sourceInfo.id || previousMeta.id || "",
        name: sourceInfo.name || sourceInfo.label || previousMeta.name || "",
        lang: sourceInfo.lang || previousMeta.lang || "und",
        dictVersion: sourceInfo.dictVersion || previousMeta.dictVersion || "0",
        description: sourceInfo.description || previousMeta.description || "",
        source: "github",
        sourceLabel: "A-Translator official GitHub",
        sourceUrl: usedUrl || sourceInfo.url || url,
        manifestUpdatedAt: sourceInfo.manifestUpdatedAt || null,
        importedAt: new Date().toISOString()
      });
    }

    return result;
  }

  async function listGithubDictionaries() {
    for (const manifestUrl of GITHUB_DICTIONARIES_MANIFEST_URLS) {
      try {
        const response = await fetch(manifestUrl, { cache: "no-store" });
        if (!response.ok) continue;

        const manifest = await response.json();
        const list = manifest && Array.isArray(manifest.dictionaries) ? manifest.dictionaries : [];

        const dictionaries = list
          .filter((dict) => {
            if (!dict || typeof dict !== "object") return false;
            if (!dict.id || !dict.url) return false;
            return true;
          })
          .map((dict) => ({
            id: String(dict.id || "").trim(),
            label: String(dict.name || dict.id || "Dictionary").trim(),
            name: String(dict.name || dict.id || "Dictionary").trim(),
            lang: String(dict.lang || "und").trim().toLowerCase(),
            dictVersion: String(dict.dictVersion || "0").trim(),
            type: String(dict.type || "custom").trim().toLowerCase(),
            system: String(dict.system || "").trim().toLowerCase(),
            description: String(dict.description || "").trim(),
            url: String(dict.url || "").trim(),
            manifestUpdatedAt: manifest.updatedAt || null
          }))
          .sort((a, b) => a.label.localeCompare(b.label));

        if (dictionaries.length > 0) return dictionaries;
      } catch (e) {
        console.warn("[A-Translator] Manifest lookup failed:", manifestUrl, e);
      }
    }

    const response = await fetch(GITHUB_DICTIONARIES_API_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("GitHub dictionary list failed: HTTP " + response.status);
    }

    const files = await response.json();
    if (!Array.isArray(files)) return [];

    return files
      .filter((file) => {
        if (!file || file.type !== "file") return false;
        if (!file.name || !file.download_url) return false;
        if (file.name.toLowerCase() === "manifest.json") return false;
        return file.name.toLowerCase().endsWith(".json");
      })
      .map((file) => ({
        id: file.name.replace(/\.json$/i, ""),
        label: file.name.replace(/\.json$/i, ""),
        name: file.name.replace(/\.json$/i, ""),
        lang: "und",
        dictVersion: "0",
        description: "",
        url: file.download_url,
        manifestUpdatedAt: null
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  function compareDictionaryVersions(a, b) {
    const pa = String(a || "0").split(/[.-]/).map((x) => parseInt(x, 10) || 0);
    const pb = String(b || "0").split(/[.-]/).map((x) => parseInt(x, 10) || 0);
    const len = Math.max(pa.length, pb.length);

    for (let i = 0; i < len; i++) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }

    return 0;
  }

  function uninstall() {
    document.getElementById("alchemy-translate-editor")?.remove();

    localStorage.removeItem(KEY_DICT);
    localStorage.removeItem(KEY_ENABLED);
    localStorage.removeItem(KEY_DICT_META);
    localStorage.removeItem(KEY_META_LEGACY);
    localStorage.removeItem(KEY_DICT_PACKS);
    localStorage.removeItem(KEY_ACTIVE_PACK_IDS);
    localStorage.removeItem(KEY_LAST_STACKS);
    localStorage.removeItem(KEY_UPDATE_CHECK);
    localStorage.removeItem(KEY_USER_TEXTS);
    localStorage.removeItem(KEY_USER_TEXTS_CLEANED);
    localStorage.removeItem(KEY_AUTO_SYSTEM);
    localStorage.removeItem(KEY_WELCOME);
    core.enabled = false; // nothing typed is stored again before the reload

    try { delete window.AlchemyTranslate; } catch (_) {}
    try { delete window.__AlchemyTranslateCore__; } catch (_) {}

    console.log("[A-Translator] uninstalled. Reloading…");
    setTimeout(() => location.reload(), 50);
  }

  function resetDictionary() {
    localStorage.removeItem(KEY_DICT);
    localStorage.removeItem(KEY_DICT_META);
    localStorage.removeItem(KEY_META_LEGACY);
    localStorage.removeItem(KEY_DICT_PACKS);
    localStorage.removeItem(KEY_ACTIVE_PACK_IDS);
    localStorage.removeItem(KEY_LAST_STACKS);
    localStorage.removeItem(KEY_UPDATE_CHECK);

    core.loadDictFromStorage();
    core.scheduleApplyTouched();

    console.log("[A-Translator] dictionary reset.");
  }

  // Interface language: English by default; when the active language dictionary translates a UI string
  // (the keys are the English strings themselves), its translation is shown instead.
  function t(s) {
    try {
      const r = core.translateString(String(s));
      return r || String(s);
    } catch (_) {
      return String(s);
    }
  }
  // Texts with a variable part. Their dictionary keys are prefixed with "a-translator: " so that they can never
  // match (as patterns) a text of the Alchemy page itself.
  function tf(template, vars) {
    const fill = (str) => String(str).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m));
    try {
      const baseKey = ("a-translator: " + template).toLowerCase();
      const count = vars && vars.n !== undefined ? Number(vars.n) : NaN;
      const plural = Number.isFinite(count) ? core.dict.get(baseKey + "|" + core._pluralCategory(count)) : null;
      const tr = plural || core.dict.get(baseKey);
      if (tr) return fill(tr);
    } catch (_) {}
    return fill(template);
  }

  function openEditor() {
    let textarea;

    const dictToLines = (dict) =>
      Object.entries(dict)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([src, dst]) => formatLine(src, dst))
        .join("\n");

    // One entry = one line of the editor. A line break inside a text is shown as \n.
    const formatLine = (src, dst) => (src + " = " + dst).replace(/\r\n|\r|\n/g, "\\n");

    // Keys of the dictionaries shown in the editor: some contain "=" themselves ("games||path=/roadmap").
    let knownKeys = new Set();

    // Returns { src, dst } (dst may be empty), or null when the line is not an entry.
    function parseLine(line) {
      const text = String(line || "").trim();
      if (!text || text.startsWith("#")) return null;
      const entry = (end, start) => ({
        src: text.slice(0, end).replace(/\\n/g, "\n").trim().toLowerCase(),
        dst: text.slice(start).replace(/\\n/g, "\n").trim()
      });

      let found = null;
      for (let i = text.indexOf(" = "); i !== -1; i = text.indexOf(" = ", i + 1)) {
        const candidate = entry(i, i + 3);
        if (!found || knownKeys.has(candidate.src)) found = candidate;
      }
      if (!found && text.endsWith(" =")) found = entry(text.length - 2, text.length);
      if (!found) {
        const i = text.indexOf("=");
        // "word=translation" is accepted; an unfinished "word||path=..." is not an entry yet.
        if (i !== -1 && !text.slice(0, i).includes("|")) found = entry(i, i + 1);
      }
      return found && found.src ? found : null;
    }

    function loadDictionaryWithoutUserOverrides() {
      const packs = loadDictionaryPacks();
      const activeIds = loadActivePackIds();
      const idsWithoutUser = activeIds.filter((id) => {
        const pack = packs[id];
        const type = String(pack?.meta?.type || "").trim().toLowerCase();
        return type !== "user";
      });

      if (Object.keys(packs).length > 0 && idsWithoutUser.length > 0) {
        return compileActiveDictionary(packs, idsWithoutUser);
      }

      return loadDictionary();
    }

    const existing = document.getElementById("alchemy-translate-editor");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "alchemy-translate-editor";
    const editorStyle = document.createElement("style");
    editorStyle.textContent = EDITOR_CSS;
    overlay.appendChild(editorStyle);

    const make = (tag, className, ...children) => {
      const el = document.createElement(tag);
      el.className = className;
      if (tag === "button") el.type = "button";
      el.append(...children);
      return el;
    };
    const svg = (paths, size = 16) => {
      const holder = document.createElement("div");
      holder.innerHTML =
        "<svg width='" + size + "' height='" + size + "' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" + paths + "</svg>";
      return holder.firstChild;
    };
    const makeRoundButton = (label, paths) => {
      const b = make("button", "at-round", svg(paths));
      b.setAttribute("aria-label", label);
      return b;
    };

    const panel = make("div", "at-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "A-Translator");

    // Menus of the header: one at a time, closed by a press outside or Escape
    let openedMenu = null;
    function closeMenu(focusAnchor) {
      if (!openedMenu) return;
      const { menu, anchor } = openedMenu;
      openedMenu = null;
      menu.hidden = true;
      anchor.setAttribute("aria-expanded", "false");
      if (focusAnchor) anchor.focus();
    }
    function attachMenu(anchor, menu, onOpen) {
      menu.hidden = true;
      anchor.setAttribute("aria-expanded", "false");
      panel.appendChild(menu);
      anchor.addEventListener("click", (e) => {
        const wasOpen = openedMenu?.menu === menu;
        closeMenu();
        if (wasOpen) return;
        openedMenu = { menu, anchor };
        menu.hidden = false;
        anchor.setAttribute("aria-expanded", "true");
        const a = anchor.getBoundingClientRect(), p = panel.getBoundingClientRect();
        menu.style.top = a.bottom - p.top + 8 + "px";
        menu.style.left = Math.max(8, Math.min(a.left + a.width / 2 - p.left - menu.offsetWidth / 2, p.width - menu.offsetWidth - 8)) + "px";
        menu.style.maxHeight = Math.max(140, window.innerHeight - a.bottom - 24) + "px";
        if (onOpen) onOpen();
        if (e.detail === 0) menu.querySelector("button")?.focus();
      });
    }
    overlay.addEventListener("pointerdown", (e) => {
      if (openedMenu && !openedMenu.menu.contains(e.target) && !openedMenu.anchor.contains(e.target)) closeMenu();
    }, true);

    function openConfirmDialog({ title = t("Confirm action"), message = "", confirmLabel = t("Confirm"), cancelLabel = t("Cancel"), danger = false } = {}) {
      return new Promise((resolve) => {
        document.getElementById("a-translator-confirm-dialog")?.remove();
        const previousFocus = document.activeElement;

        const confirmOverlay = document.createElement("div");
        confirmOverlay.id = "a-translator-confirm-dialog";

        const box = make("div", "at-box");

        const heading = document.createElement("div");
        heading.textContent = title;
        heading.className = "at-box-title";

        const bodyText = document.createElement("div");
        bodyText.textContent = message;
        bodyText.className = "at-box-text";

        const actions = make("div", "at-box-actions");

        const btnCancel = makePillButton(cancelLabel);
        const btnConfirm = makePillButton(confirmLabel, danger ? "at-danger" : "at-main");

        const closeConfirm = (value) => {
          confirmOverlay.remove();
          resolve(value);
        };

        btnCancel.addEventListener("click", () => closeConfirm(false));
        btnConfirm.addEventListener("click", () => closeConfirm(true));
        confirmOverlay.addEventListener("click", (e) => {
          if (e.target === confirmOverlay) closeConfirm(false);
        });
        confirmOverlay.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            // Only this dialog: the same key must not reach the editor, which would ask again.
            e.preventDefault();
            e.stopPropagation();
            closeConfirm(false);
            if (previousFocus === textarea || previousFocus === searchInput) previousFocus.focus();
          }
          if (e.key === "Enter") {
            e.preventDefault();
            closeConfirm(document.activeElement !== btnCancel);
          }
        });

        if (cancelLabel) actions.append(btnCancel);
        actions.append(btnConfirm);
        box.append(heading, bodyText, actions);
        confirmOverlay.appendChild(box);
        panel.appendChild(confirmOverlay);

        setTimeout(() => btnConfirm.focus(), 0);
      });
    }

    const importInput = document.createElement("input");
    importInput.type = "file";
    importInput.accept = ".json,application/json";
    importInput.style.display = "none";
    panel.appendChild(importInput);

    const importMode = "replace";

    const initialEnabled = loadEnabledFlag();
    let draftEnabled = initialEnabled;
    let editorHasUnsavedChanges = false;
    let draftTextEditedByUser = false;

    const GLOBE = "<circle cx='12' cy='12' r='9'/><path d='M3 12h18'/><path d='M12 3c2.4 2.6 3.6 5.6 3.6 9S14.4 18.4 12 21c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z'/>";
    const logo = make("div", "at-logo", svg(GLOBE, 29));
    const title = make("div", "at-title", "A-Translator", make("small", "", SCRIPT_VERSION));
    const subtitle = make("div", "at-subtitle");

    const btnEditDictionary = makeRoundButton(t("Edit current dictionary"), "<path d='M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z'/>");
    attachTooltip(btnEditDictionary, t("Edit current dictionary"), "top");
    const btnAdd = makePillButton(t("Add a dictionary"), "at-main");
    const btnMore = makeRoundButton(t("More"), "<path d='M5 12h.01M12 12h.01M19 12h.01' stroke-width='3.4'/>");
    const headerActions = make("div", "at-actions", btnEditDictionary, btnAdd, btnMore);

    const header = make("div", "at-header", logo, title, subtitle, headerActions);

    const makeMenuItem = (label, paths, className = "") => {
      const b = make("button", ("at-item " + className).trim(), svg(paths), make("span", "", label));
      b.addEventListener("click", () => closeMenu());
      return b;
    };

    const btnExport = makeMenuItem(t("Export active modules"), "<path d='M12 16V4M7 8l5-5 5 5M5 20h14'/>");
    btnExport.addEventListener("click", () => {
      const activeDraftEntries = Object.keys(draftPacks).length > 0
        ? compileActiveDictionary(draftPacks, draftActivePackIds)
        : draftDict;
      exportDict(activeDraftEntries, draftMeta);
    });
    const btnResetDictionary = makeMenuItem(t("Delete all modules"), "<path d='M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'/>", "at-danger");
    attachMenu(btnMore, make("div", "at-menu", btnExport, make("div", "at-line"), btnResetDictionary));

    const btnImport = makeMenuItem(t("Import (local)"), "<path d='M6 3h8l4 4v14H6zM14 3v5h4'/>");
    const githubList = make("div", "");
    githubList.id = "a-translator-github-dropdown";
    attachMenu(btnAdd, make("div", "at-menu", btnImport, make("div", "at-line"), githubList), handleGithubImport);

    async function loadGithubDictionaryDraft(url, sourceInfo = null) {
      const candidates = [String(url || "").trim()].filter(Boolean);

      const version = String(sourceInfo?.dictVersion || "").trim();
      if (version && url) {
        const versionedUrl = String(url).replace(/-v[^/]*\.json$/i, "-v" + version + ".json");
        if (versionedUrl && !candidates.includes(versionedUrl)) candidates.push(versionedUrl);
      }

      let response = null;
      let usedUrl = "";
      let lastStatus = "";

      for (const candidate of candidates) {
        response = await fetch(candidate, { cache: "no-store" });
        usedUrl = candidate;

        if (response.ok) break;
        lastStatus = String(response.status);
        response = null;
      }

      if (!response || !response.ok) {
        throw new Error("GitHub import failed: HTTP " + (lastStatus || "unknown") + " — " + candidates.join(" | "));
      }

      let data;
      try {
        data = JSON.parse(await response.text());
      } catch (e) {
        console.error("[A-Translator] GitHub import: invalid JSON", e);
        return { ok: false, error: "Invalid JSON" };
      }

      let importedMeta = null;
      if (data && typeof data === "object" && !Array.isArray(data) && data.entries && typeof data.entries === "object") {
        importedMeta = data.meta && typeof data.meta === "object" ? data.meta : null;
        data = data.entries;
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        console.error("[A-Translator] GitHub import: JSON must be an object");
        return { ok: false, error: "JSON must be an object" };
      }

      const cleaned = {};
      for (const [k, v] of Object.entries(data)) {
        const src = String(k || "").trim().toLowerCase();
        const dst = String(v || "").trim();
        if (!src || !dst) continue;
        cleaned[src] = dst;
      }

      const previousMeta = draftMeta && typeof draftMeta === "object" ? draftMeta : loadMeta();
      const nextMeta = {
        ...previousMeta,
        ...(importedMeta || {}),
        id: sourceInfo?.id || previousMeta.id || "",
        name: sourceInfo?.name || sourceInfo?.label || previousMeta.name || "",
        lang: sourceInfo?.lang || importedMeta?.lang || previousMeta.lang || "und",
        dictVersion: sourceInfo?.dictVersion || importedMeta?.dictVersion || previousMeta.dictVersion || "0",
        type: sourceInfo?.type || importedMeta?.type || previousMeta.type || "custom",
        system: sourceInfo?.system || importedMeta?.system || previousMeta.system || "",
        description: sourceInfo?.description || previousMeta.description || "",
        source: "github",
        sourceLabel: "A-Translator official GitHub",
        sourceUrl: usedUrl || sourceInfo?.url || url,
        manifestUpdatedAt: sourceInfo?.manifestUpdatedAt || null,
        importedAt: new Date().toISOString()
      };

      return {
        ok: true,
        count: Object.keys(cleaned).length,
        entries: cleaned,
        meta: nextMeta
      };
    }

    // Fills the "Add a dictionary" menu with the dictionaries published on GitHub
    let githubListRun = 0;
    async function handleGithubImport() {
      const run = ++githubListRun;
      const say = (text) => githubList.replaceChildren(make("div", "at-note", text));
      say("…");

      let dictionaries;
      try {
        dictionaries = await listGithubDictionaries();
      } catch (e) {
        console.error("[A-Translator] GitHub import error", e);
        if (run === githubListRun) say(t("GitHub import error") + " (" + String(e && e.message ? e.message : e) + ")");
        return;
      }
      if (run !== githubListRun) return;

      if (!Array.isArray(dictionaries) || dictionaries.length === 0) {
        say(t("No GitHub dictionary could be found."));
        return;
      }

      githubList.replaceChildren();
      const menuTypeOf = (dict) =>
        dict.type || (/-core$/i.test(String(dict.id || "")) ? "core" : "system");
      const menuSections = [
        { title: t("Languages"), has: (type) => type === "core" },
        { title: t("Game systems"), has: (type) => type === "system" },
        { title: t("Custom packs"), has: (type) => type !== "core" && type !== "system" }
      ];

      for (const section of menuSections) {
        const members = dictionaries.filter((dict) => section.has(menuTypeOf(dict)));
        if (members.length) githubList.append(make("div", "at-cap", section.title));

        for (const dict of members) {
          const item = make("button", "at-item",
            make("span", "", plainDash(dict.label || dict.name || dict.id || t("Dictionary"))),
            make("small", "at-chip", String(dict.dictVersion || "0")));

          item.addEventListener("click", async () => {
            closeMenu();

            const ok = await openConfirmDialog({
              title: t("Import GitHub dictionary"),
              message: plainDash(dict.label || dict.name || dict.id || t("Dictionary")),
              confirmLabel: t("Import"),
              cancelLabel: t("Cancel")
            });
            if (!ok) return;

            try {
              const res = await loadGithubDictionaryDraft(dict.url, dict);

              if (!res || res.ok === false) {
                await openConfirmDialog({
                  title: t("GitHub import failed"),
                  message: t("The selected dictionary could not be imported. Check the console for details."),
                  confirmLabel: "OK",
                  cancelLabel: t("Close")
                });
                return;
              }

              addImportedPackToDraft(res);
            } catch (err) {
              console.error("[A-Translator] GitHub import error", err);

              await openConfirmDialog({
                title: t("GitHub import error"),
                message: String(err && err.message ? err.message : err),
                confirmLabel: "OK",
                cancelLabel: t("Close")
              });
            }
          });

          githubList.append(item);
        }
      }
    }

    // The editor takes the place of the list, in a wider window
    function showDictionaryEditor(visible) {
      closeMenu();
      panel.toggleAttribute("data-editing", visible);
      listView.hidden = visible;
      body.hidden = !visible;
      (visible ? searchInput : btnEditDictionary).focus();
    }
    btnEditDictionary.addEventListener("click", () => showDictionaryEditor(true));

    btnImport.addEventListener("click", (e) => {
      e.preventDefault();

      openConfirmDialog({
        title: t("Import local dictionary"),
        message: t("Choose a local JSON dictionary module."),
        confirmLabel: t("Import"),
        cancelLabel: t("Cancel")
      }).then((ok) => {
        if (!ok) return;

        importInput.value = "";
        importInput.click();
      });
    });

    let filterQuery = "";
    let candidateMode = false;
    let pageCandidates = [];
    let visibleCandidateKeys = [];
    let draftDictBeforeTyping = {};

    let draftDict = loadDictionary();
    let draftMeta = loadMeta();
    let draftBaseDict = loadDictionaryWithoutUserOverrides();
    let fullText = dictToLines(draftDict);
    let currentFilteredKeys = null;
    let hasUnsavedChanges = false;

    const serializePackIds = (ids) => JSON.stringify(
      (Array.isArray(ids) ? ids : [])
        .map((id) => String(id || "").trim())
        .filter(Boolean)
        .sort()
    );

    let draftActivePackIds = loadActivePackIds();
    let draftPacks = loadDictionaryPacks();
    let savedActivePackIdsSnapshot = serializePackIds(draftActivePackIds);

    // Dictionaries imported, updated or deleted since the last save. Nothing is written before "Save".
    const changedPackIds = new Set();
    const deletedPackIds = new Set();

    // Turning a language off, or choosing another one, keeps in mind what was active with it.
    const lastStacks = loadLastStacks();
    function rememberActiveStack() {
      const activeIds = draftActivePackIds || [];
      const coreId = activeIds.find((id) => getDictionaryPackType(draftPacks[id]) === "core");
      if (coreId) lastStacks[getDictionaryPackLang(draftPacks[coreId])] = [...activeIds];
    }

    const isUserPackId = (id) => getDictionaryPackType(draftPacks[id]) === "user";

    // The text shown in the editor is the active stack; the base is the same stack without the personal edits.
    let draftTextIncludesUserPack = false;
    function rebuildDraftText() {
      const activeIds = draftActivePackIds || [];
      draftDict = compileActiveDictionary(draftPacks, activeIds);
      draftBaseDict = compileActiveDictionary(draftPacks, activeIds.filter((id) => !isUserPackId(id)));
      draftTextIncludesUserPack = activeIds.some(isUserPackId);
      draftTextEditedByUser = false;
      knownKeys = new Set(Object.keys(draftDict));
    }

    // Up to 2.4.0 the editor misread the entries whose key contains "=" and the texts of several lines, and stored the
    // pieces as personal edits. Those exact pieces are found by reading the dictionaries the old way, then removed.
    function removeMisreadUserEntries() {
      const userIds = Object.keys(draftPacks).filter(isUserPackId);
      if (!userIds.length) return;

      const misread = new Set();
      const pair = (src, dst) => JSON.stringify([src, dst]);
      for (const id of Object.keys(draftPacks)) {
        if (isUserPackId(id)) continue;
        const source = compileActiveDictionary(draftPacks, [id]);
        for (const [k, v] of Object.entries(source)) {
          if (!k.includes("=") && !/[\r\n]/.test(k + v)) continue;
          for (const line of (k + " = " + v).split(/\r\n|\r|\n/)) {
            const i = line.indexOf("=");
            if (i === -1) continue;
            const src = line.slice(0, i).trim().toLowerCase();
            const dst = line.slice(i + 1).trim();
            if (src && dst && source[src] !== dst) misread.add(pair(src, dst));
          }
        }
      }

      for (const id of userIds) {
        const entries = draftPacks[id].entries || {};
        const kept = Object.entries(entries).filter(([k, v]) => !misread.has(pair(k, v)));
        if (kept.length === Object.keys(entries).length) continue;
        if (!kept.length && !getRemovedKeys(draftPacks[id]).length) { removePackFromDraft(id); continue; }
        draftPacks = { ...draftPacks, [id]: { ...draftPacks[id], entries: Object.fromEntries(kept) } };
        changedPackIds.add(id);
      }
    }

    if (Object.keys(draftPacks).length > 0) rebuildDraftText();

    function getDraftLang() {
      const activeIds = draftActivePackIds || [];
      const mainId = activeIds.find((id) => getDictionaryPackType(draftPacks[id]) === "core") || activeIds[0];
      const lang = mainId ? getDictionaryPackLang(draftPacks[mainId]) : String(draftMeta?.lang || "").trim().toLowerCase();
      return lang || String(navigator.language || "und").split("-")[0].toLowerCase() || "und";
    }

    // Entries of the dictionaries whose line was deleted in the editor. A key the editor cannot read back is never one.
    function findRemovedKeys() {
      if (!draftTextEditedByUser) return [];
      const missing = Object.keys(draftBaseDict).filter((k) => !Object.prototype.hasOwnProperty.call(draftDict, k));
      return missing.filter((k) => parseLine(formatLine(k, draftBaseDict[k]))?.src === k);
    }

    // Puts what was typed in the editor into the personal edits of the draft: only what differs from the dictionaries.
    function commitTextEdits() {
      if (!draftTextEditedByUser) return;
      const removed = new Set(findRemovedKeys());
      draftTextEditedByUser = false;

      const lang = getDraftLang();
      const id =
        (draftActivePackIds || []).find(isUserPackId) || (lang !== "und" ? lang + "-user" : "user-overrides");
      const existingPack = draftPacks[id] && typeof draftPacks[id] === "object" ? draftPacks[id] : null;

      // Personal edits that were switched off are not in the text: keep them.
      const entries = existingPack && !draftTextIncludesUserPack ? { ...existingPack.entries } : {};
      for (const [k, v] of Object.entries(draftDict || {})) {
        const src = String(k || "").trim().toLowerCase();
        const dst = String(v || "").trim();
        if (!src || !dst) continue;
        if (dst !== String(draftBaseDict[src] || "").trim()) entries[src] = dst;
      }

      // Deletions the text could not show: personal edits switched off, or dictionary not active now.
      for (const k of getRemovedKeys(existingPack)) {
        if ((!draftTextIncludesUserPack || !(k in draftBaseDict)) && !(k in entries)) removed.add(k);
      }

      if (Object.keys(entries).length === 0 && removed.size === 0) {
        if (existingPack) removePackFromDraft(id);
        return;
      }

      draftPacks = {
        ...draftPacks,
        [id]: {
          meta: {
            ...(existingPack?.meta || {}),
            id,
            name: existingPack?.meta?.name || "User overrides",
            lang,
            type: "user",
            dictVersion: existingPack?.meta?.dictVersion || "0",
            scriptVersion: SCRIPT_VERSION,
            source: "user",
            sourceLabel: "User overrides",
            removed: removed.size ? [...removed].sort() : undefined
          },
          entries
        }
      };
      changedPackIds.add(id);
      deletedPackIds.delete(id);
      draftActivePackIds = normalizeActivePackIds(draftPacks, [...(draftActivePackIds || []), id], lang);
    }

    function removePackFromDraft(id) {
      draftPacks = { ...draftPacks };
      delete draftPacks[id];
      draftActivePackIds = (draftActivePackIds || []).filter((otherId) => otherId !== id);
      changedPackIds.delete(id);
      deletedPackIds.add(id);
    }

    function refreshDraftView() {
      rebuildDraftText();
      filterQuery = "";
      searchInput.value = "";
      refreshTextarea();
      refreshCurrentDictionaryInfo();
      setUnsavedChanges(true);
    }

    function addImportedPackToDraft(res) {
      commitTextEdits();

      const id = String(res.meta?.id || "").trim();
      if (!id) return;
      const type = String(res.meta.type || "core").trim().toLowerCase();
      const lang = String(res.meta.lang || "und").trim().toLowerCase();

      draftMeta = res.meta;
      draftPacks = { ...draftPacks, [id]: { meta: res.meta, entries: res.entries } };
      changedPackIds.add(id);
      deletedPackIds.delete(id);

      const activeIds = draftActivePackIds || [];
      draftActivePackIds = normalizeActivePackIds(
        draftPacks,
        type === "core" ? [id, ...activeIds] : [...activeIds, id],
        lang
      );
      draftEnabled = true;

      refreshDraftView();
    }

    async function deleteDictionaryPack(packId) {
      const id = String(packId || "").trim();
      const pack = draftPacks[id];
      if (!pack) return;

      const ok = await openConfirmDialog({
        title: t("Delete Module?"),
        message: getDictionaryPackDisplayName(pack, id),
        confirmLabel: t("Delete"),
        cancelLabel: t("Cancel"),
        danger: true
      });
      if (!ok) return;

      commitTextEdits();
      removePackFromDraft(id);
      // The language just deleted was the only thing active: go back to what was active at the last save.
      if (draftActivePackIds.length === 0) draftActivePackIds = normalizeActivePackIds(draftPacks, loadActivePackIds());
      if (String(draftMeta?.id || "") === id) {
        const nextId = (draftActivePackIds || [])[0];
        draftMeta = nextId ? { ...draftPacks[nextId].meta } : {};
      }
      refreshDraftView();
    }

    function updateUnsavedChangesState() {
      hasUnsavedChanges =
        editorHasUnsavedChanges ||
        draftEnabled !== initialEnabled ||
        serializePackIds(draftActivePackIds) !== savedActivePackIdsSnapshot;
      if (typeof unsavedChangesLabel !== "undefined") {
        unsavedChangesLabel.textContent = hasUnsavedChanges ? t("Unsaved changes") : "";
      }
      if (typeof btnSave !== "undefined") {
        btnSave.disabled = !hasUnsavedChanges;
      }
    }

    function setUnsavedChanges(value) {
      editorHasUnsavedChanges = !!value;
      updateUnsavedChangesState();
    }

    function refreshTextarea() {
      fullText = dictToLines(draftDict);
      renderTextarea();
    }

    function loadLocalDictionaryDraft(jsonText, mode = "replace", sourceInfo = {}) {
      mode = mode === "merge" ? "merge" : "replace";

      let data;
      try {
        data = JSON.parse(String(jsonText || "").trim());
      } catch (e) {
        console.error("[A-Translator] Import: invalid JSON", e);
        return { ok: false, error: "Invalid JSON: " + (e && e.message ? e.message : e) };
      }

      let importedMeta = null;
      if (data && typeof data === "object" && !Array.isArray(data) && data.entries && typeof data.entries === "object") {
        importedMeta = data.meta && typeof data.meta === "object" ? data.meta : null;
        data = data.entries;
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        console.error("[A-Translator] Import: JSON must be an object");
        return { ok: false, error: "JSON must be an object" };
      }

      const cleaned = {};
      for (const [k, v] of Object.entries(data)) {
        const src = String(k || "").trim().toLowerCase();
        const dst = String(v || "").trim();
        if (!src || !dst) continue;
        cleaned[src] = dst;
      }

      let addedCount = 0;
      if (mode === "merge") {
        for (const k of Object.keys(cleaned)) {
          if (!Object.prototype.hasOwnProperty.call(draftDict, k)) addedCount++;
        }
      } else {
        addedCount = Object.keys(cleaned).length;
      }

      const nextEntries = mode === "merge" ? { ...draftDict, ...cleaned } : cleaned;
      const previousMeta = draftMeta && typeof draftMeta === "object" ? draftMeta : loadMeta();
      const metaSource = importedMeta && typeof importedMeta === "object" ? importedMeta : {};

      const lang = String(metaSource.lang || previousMeta.lang || "und").trim().toLowerCase() || "und";
      const rawType = String(metaSource.type || "user").trim().toLowerCase();
      const importedType = ["core", "system", "custom", "user"].includes(rawType) ? rawType : "user";
      const fileStem = String(sourceInfo?.fileName || "")
        .replace(/\.[^.]+$/i, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const userPackId = lang !== "und" ? lang + "-user" : "user-overrides";
      const fallbackId = importedType === "user"
        ? userPackId
        : fileStem || (lang !== "und" ? lang + "-" + importedType : importedType + "-local");
      let localId = String(metaSource.id || fallbackId).trim();

      if (importedType !== "user" && (localId === userPackId || localId === "user-overrides")) {
        localId += "-" + importedType;
      }

      const nextMeta = {
        ...metaSource,
        id: localId,
        name: metaSource.name || metaSource.label || (importedType === "user" ? "User overrides" : "Local " + importedType + " pack"),
        lang,
        type: importedType,
        dictVersion: metaSource.dictVersion || previousMeta.dictVersion || "0",
        scriptVersion: metaSource.scriptVersion || SCRIPT_VERSION,
        source: importedType === "user" ? "user" : "local",
        sourceLabel: importedType === "user" ? "User overrides" : "Local import",
        sourceUrl: "",
        importedAt: new Date().toISOString()
      };

      return {
        ok: true,
        count: addedCount,
        mode,
        entries: nextEntries,
        meta: nextMeta
      };
    }

    importInput.addEventListener("change", async () => {
      const file = importInput.files && importInput.files[0];
      if (!file) return;
      const showImportError = (reason) =>
        openConfirmDialog({
          title: t("Import failed"),
          message:
            file.name + "\n\n" +
            t("The selected dictionary could not be imported. Check the console for details.") + "\n\n" + reason,
          confirmLabel: "OK",
          cancelLabel: ""
        });

      try {
        const text = await file.text();
        const res = loadLocalDictionaryDraft(text, importMode, { fileName: file.name });

        if (!res || res.ok === false) {
          showImportError(res?.error || "");
          return;
        }

        addImportedPackToDraft(res);

      } catch (e) {
        console.error("[A-Translator] import error", e);
        showImportError(String(e && e.message ? e.message : e));
      } finally {
        importInput.value = "";
      }
    });

    const dictionaryPacksInfo = make("div", "at-packs");

    function escapeHtml(value) {
      return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    // Same dash in every name, whatever the file says
    function plainDash(name) {
      return String(name).trim().replace(/\s+[\u2013\u2014]\s+/g, " - ");
    }

    function getDictionaryPackDisplayName(pack, id) {
      const meta = pack && pack.meta && typeof pack.meta === "object" ? pack.meta : {};
      return plainDash(meta.name || meta.label || id || "Dictionary pack");
    }

    function getDictionaryPackSecondaryLabel(pack, id, countOverride = null) {
      const count = Number.isFinite(countOverride)
        ? countOverride
        : Object.keys(pack?.entries || {}).length;
      if (count === 1) return t("1 entry");
      let shown = String(count);
      try { shown = count.toLocaleString(getDraftLang().replace("_", "-")); } catch (_) {}
      return tf("{n} entries", { n: count }).replace(String(count), shown);
    }

    function getDictionaryPackVersionLabel(pack) {
      const raw = String(pack?.meta?.dictVersion || "0").trim().replace(/^v\s*/i, "");
      return raw || "0";
    }

    let updateAvailablePackIds = new Set();
    // Dictionaries found on GitHub by the last successful check: only these can be said to be up to date
    let checkedPackIds = new Set();
    let pendingDictionaryUpdatesByPackId = new Map();

    function renderDictionaryPacksInfo() {
      const packs = draftPacks && typeof draftPacks === "object" && !Array.isArray(draftPacks)
        ? draftPacks
        : loadDictionaryPacks();
      const activeIds = Array.isArray(draftActivePackIds) ? draftActivePackIds : loadActivePackIds();
      const activeSet = new Set(activeIds);

      const allPacks = Object.entries(packs || {})
        .map(([id, pack]) => ({ id, pack }))
        .filter(({ pack }) => !!pack);

      const activePacks = allPacks.filter(({ id }) => activeSet.has(id));
      const inactivePacks = allPacks.filter(({ id }) => !activeSet.has(id));

      const getPackType = getDictionaryPackType;
      const getPackLang = getDictionaryPackLang;

      const preferredLang = String(draftMeta?.lang || "").trim().toLowerCase();
      const fallbackCorePack = allPacks.find(({ pack }) => {
        if (getPackType(pack) !== "core") return false;
        if (!preferredLang) return true;
        return getPackLang(pack) === preferredLang;
      });
      const corePacks = activePacks.filter(({ pack }) => getPackType(pack) === "core");
      const activeLang = getPackLang(corePacks[0]?.pack || activePacks[0]?.pack || fallbackCorePack?.pack || allPacks[0]?.pack || null);

      const sameLanguage = ({ pack }) => getPackLang(pack) === activeLang;

      // Every stored language is listed, so that each one can be chosen or deleted.
      const languagePacks = allPacks
        .filter(({ pack }) => getPackType(pack) === "core");

      const systemPacks = activePacks.filter(({ pack }) => getPackType(pack) === "system");
      const customPacks = activePacks.filter(({ pack }) => getPackType(pack) === "custom");
      const userPacks = activePacks.filter(({ pack }) => getPackType(pack) === "user");

      const availableSystemPacks = inactivePacks
        .filter(sameLanguage)
        .filter(({ pack }) => getPackType(pack) === "system");

      const availableCustomPacks = inactivePacks
        .filter(sameLanguage)
        .filter(({ pack }) => getPackType(pack) === "custom");

      const availableUserPacks = inactivePacks
        .filter(sameLanguage)
        .filter(({ pack }) => getPackType(pack) === "user");

      const sortPackItems = (items) =>
        [...items].sort((a, b) =>
          getDictionaryPackDisplayName(a.pack, a.id).localeCompare(
            getDictionaryPackDisplayName(b.pack, b.id),
            undefined,
            { sensitivity: "base" }
          )
        );

      const getEffectiveEntryCount = ({ id, pack }) => {
        const entries = pack?.entries && typeof pack.entries === "object" && !Array.isArray(pack.entries)
          ? pack.entries
          : {};
        const rawCount = Object.keys(entries).length;
        const type = getPackType(pack);

        if (type === "core" || type === "user") return rawCount + getRemovedKeys(pack).length;

        const baseTypes = type === "system" ? new Set(["core"]) : new Set(["core", "system"]);
        const baseIds = activeIds.filter((otherId) => {
          if (otherId === id) return false;
          const otherPack = packs[otherId];
          if (!otherPack) return false;
          return baseTypes.has(getPackType(otherPack));
        });

        if (baseIds.length === 0) return rawCount;

        const baseDict = compileActiveDictionary(packs, baseIds);
        let count = 0;

        for (const [k, v] of Object.entries(entries)) {
          const src = String(k || "").trim().toLowerCase();
          const dst = String(v || "").trim();
          if (!src || !dst) continue;
          if (baseDict[src] !== dst) count++;
        }

        return count;
      };

      const renderPackLine = ({ id, pack }, active) => {
        const name = getDictionaryPackDisplayName(pack, id);
        const type = getPackType(pack);
        const packId = String(id || "").trim();
        const hasUpdate = active && updateAvailablePackIds.has(packId);
        const details = getDictionaryPackSecondaryLabel(pack, id, getEffectiveEntryCount({ id, pack })) +
          (active && !hasUpdate && checkedPackIds.has(packId) ? " · " + t("up to date") : "");

        return "<div class='at-pack-row' data-pack-id='" + escapeHtml(id) + "'" + (active ? "" : " data-off") + ">" +
          "<button type='button' class='at-switch at-pack-toggle' role='switch' aria-checked='" + active + "' aria-label='" + escapeHtml(name) + "'></button>" +
          "<div class='at-name'><b title='" + escapeHtml(name) + "'>" + escapeHtml(name) + "</b><small>" + escapeHtml(details) + "</small></div>" +
          (hasUpdate ? "<button type='button' class='at-pack-update' data-pack-id='" + escapeHtml(packId) + "'>" + escapeHtml(t("Update")) + "</button>" : "") +
          (type === "user" ? "" : "<span class='at-chip'>" + escapeHtml(getDictionaryPackVersionLabel(pack)) + "</span>") +
          "<button type='button' class='at-pack-delete' title='" + escapeHtml(t("Delete")) + "' aria-label='" + escapeHtml(t("Delete") + " " + name) + "'>&times;</button>" +
        "</div>";
      };

      const renderSection = (config, items) => {
        // Personal dictionaries appear once there are some
        if (!items.length && !config.emptyText) return "";
        return "<div class='at-cap'>" + escapeHtml(config.title) +
          "<button type='button' class='at-section-info' data-info-text='" + escapeHtml(config.info) + "' aria-label='" + escapeHtml(tf("About {title}", { title: config.title })) + "'>?</button></div>" +
          (items.length
            ? items.map((item) => renderPackLine(item, activeSet.has(item.id))).join("")
            : "<div class='at-empty'>" + escapeHtml(config.emptyText) + "</div>");
      };

      const focused = dictionaryPacksInfo.contains(document.activeElement) ? document.activeElement : null;
      const focusedPackId = focused?.closest(".at-pack-row")?.dataset.packId;
      const systemItems = sortPackItems([...systemPacks, ...availableSystemPacks]);
      infoTip.hidden = true;

      dictionaryPacksInfo.innerHTML =
        renderSection({ title: t("Language"), emptyText: t("No language available"), info: t("Base Alchemy UI translation for one language. Disable it to turn off the active translation stack.") }, sortPackItems(languagePacks)) +
        renderSection({ title: t("Game systems"), emptyText: t("No system dictionary available"), info: t("Translations for the interface of a specific game system. It does not translate that system's rules or content.") + " " + t("In a game or universe, the dictionaries of the other systems are set aside.") }, systemItems) +
        renderSection({ title: t("Custom packs"), info: t("Optional add-on dictionaries for homebrew, table-specific vocabulary, or extra UI terms.") }, sortPackItems([...customPacks, ...availableCustomPacks])) +
        renderSection({ title: t("User overrides"), info: t("Your personal edits. These entries are applied after other modules and can override them.") }, sortPackItems([...userPacks, ...availableUserPacks]));

      // The list was drawn again: the keyboard stays on the same switch
      if (focusedPackId) [...dictionaryPacksInfo.querySelectorAll(".at-pack-row")].find((row) => row.dataset.packId === focusedPackId)?.querySelector(".at-pack-toggle").focus();

      subtitleCount.textContent = activeIds.length === 0
        ? t("No active language")
        : activeIds.length === 1 ? t("1 active dictionary") : tf("{n} active dictionaries", { n: activeIds.length });

      dictionaryPacksInfo.querySelectorAll(".at-section-info").forEach((button) => {
        const showInfo = () => {
          infoTip.textContent = button.dataset.infoText || "";
          infoTip.hidden = false;
          infoTip.style.top = button.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + 6 + "px";
        };
        const hideInfo = () => {
          infoTip.hidden = true;
        };

        button.addEventListener("mouseenter", showInfo);
        button.addEventListener("mouseleave", hideInfo);
        button.addEventListener("focus", showInfo);
        button.addEventListener("blur", hideInfo);
      });

      dictionaryPacksInfo.querySelectorAll(".at-pack-update").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          updateDictionaryPack(button.dataset.packId || "");
        });
      });

      dictionaryPacksInfo.querySelectorAll(".at-pack-delete").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          deleteDictionaryPack(button.closest(".at-pack-row").dataset.packId || "");
        });
      });


      dictionaryPacksInfo.querySelectorAll(".at-pack-toggle").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();

          const row = button.closest(".at-pack-row");
          const packId = row.dataset.packId;
          if (!packId) return;

          const pack = packs[packId];
          if (!pack) return;

          const type = getPackType(pack);

          if (type === "core") {
            rememberActiveStack();
            if (activeSet.has(packId)) {
              draftActivePackIds = [];
              draftEnabled = false;
            } else {
              draftEnabled = true;
              const lang = getPackLang(pack);
              const previousIds = Array.isArray(lastStacks[lang]) ? lastStacks[lang] : [];
              draftActivePackIds = normalizeActivePackIds(packs, [packId, ...previousIds, ...draftActivePackIds], lang);
            }

            updateUnsavedChangesState();
            renderDictionaryPacksInfo();
            return;
          }

          const nextActiveIds = new Set(draftActivePackIds);

          if (nextActiveIds.has(packId)) {
            nextActiveIds.delete(packId);
          } else {
            nextActiveIds.add(packId);
            draftEnabled = true;
          }

          draftActivePackIds = draftEnabled
            ? normalizeActivePackIds(packs, Array.from(nextActiveIds), activeLang)
            : [];
          updateUnsavedChangesState();
          renderDictionaryPacksInfo();
        });
      });
    }

    function refreshCurrentDictionaryInfo() {
      updateAvailablePackIds = new Set();
      checkedPackIds = new Set();
      renderDictionaryPacksInfo();
      refreshCurrentDictionaryStatus();
    }

    const infoTip = make("div", "at-tip");
    infoTip.hidden = true;
    const subtitleCount = make("span", "");
    const subtitleStatus = make("span", "");
    subtitle.append(subtitleCount, subtitleStatus);

    function setCurrentDictionaryStatus(text, color = "") {
      subtitleStatus.textContent = text ? " · " + text : "";
      subtitleStatus.style.color = color;
    }

    async function refreshCurrentDictionaryStatus() {
      pendingDictionaryUpdatesByPackId = new Map();
      updateAvailablePackIds = new Set();
      checkedPackIds = new Set();

      const packs = draftPacks && typeof draftPacks === "object" && !Array.isArray(draftPacks)
        ? draftPacks
        : {};
      const activeSet = new Set(Array.isArray(draftActivePackIds) ? draftActivePackIds : []);
      const candidates = Object.entries(packs).filter(([id, pack]) => {
        if (!activeSet.has(id)) return false;
        const type = getDictionaryPackType(pack);
        if (type !== "core" && type !== "system") return false;
        const meta = pack?.meta && typeof pack.meta === "object" ? pack.meta : {};
        return ["github", "local"].includes(String(meta.source || "").toLowerCase()) && !!meta.id;
      });
      if (Object.keys(packs).length === 0) {
        setCurrentDictionaryStatus("");
        return;
      }

      if (candidates.length === 0) {
        setCurrentDictionaryStatus("");
        return;
      }

      setCurrentDictionaryStatus("…");

      try {
        const dictionaries = await listGithubDictionaries();

        saveUpdateCheck(Date.now(), dictionaries);

        const updates = findDictionaryUpdates(packs, draftActivePackIds, dictionaries);
        for (const [packId, remote] of updates) {
          updateAvailablePackIds.add(packId);
          pendingDictionaryUpdatesByPackId.set(packId, remote);
        }
        for (const [packId, pack] of candidates) if (findPublishedDictionary(pack.meta, dictionaries)) checkedPackIds.add(packId);

        if (updateAvailablePackIds.size > 0) {
          renderDictionaryPacksInfo();
          setCurrentDictionaryStatus(t("Update available"), "#e6c88f");
        } else {
          renderDictionaryPacksInfo();
          setCurrentDictionaryStatus(checkedPackIds.size ? t("up to date") : "");
        }
      } catch (e) {
        console.warn("[A-Translator] Version check failed", e);
        setCurrentDictionaryStatus(t("Status: Check failed"), "#ff8f94");
      }
    }

    async function updateDictionaryPack(packId) {
      const pendingDictionaryUpdate = pendingDictionaryUpdatesByPackId.get(String(packId || "").trim());
      if (!pendingDictionaryUpdate) return;

      const ok = await openConfirmDialog({
        title: t("Update module"),
        message:
          plainDash(pendingDictionaryUpdate.label || pendingDictionaryUpdate.name || pendingDictionaryUpdate.id || t("Dictionary")) +
          "\n\n" + t("This will update this module to the latest GitHub version."),
        confirmLabel: t("Update"),
        cancelLabel: t("Cancel")
      });

      if (!ok) return;

      try {
        const res = await loadGithubDictionaryDraft(
          pendingDictionaryUpdate.url,
          pendingDictionaryUpdate
        );

        if (!res || res.ok === false) {
          await openConfirmDialog({
            title: t("Update failed"),
            message: t("The dictionary could not be updated. Check the console for details."),
            confirmLabel: "OK",
            cancelLabel: t("Close")
          });
          return;
        }

        const oldPackId = String(packId || "").trim();
        const nextPackId = String(res.meta?.id || oldPackId).trim() || oldPackId;

        commitTextEdits();
        const wasActive = (draftActivePackIds || []).map((id) => (id === oldPackId ? nextPackId : id));
        if (oldPackId && oldPackId !== nextPackId) removePackFromDraft(oldPackId);
        draftPacks = { ...draftPacks, [nextPackId]: { meta: res.meta, entries: res.entries } };
        changedPackIds.add(nextPackId);
        deletedPackIds.delete(nextPackId);
        draftActivePackIds = normalizeActivePackIds(
          draftPacks,
          wasActive,
          String(res.meta?.lang || "").trim().toLowerCase()
        );
        draftMeta = res.meta;
        refreshDraftView();
      } catch (e) {
        console.error("[A-Translator] Dictionary update error", e);
        await openConfirmDialog({
          title: t("Update error"),
          message: String(e && e.message ? e.message : e),
          confirmLabel: "OK",
          cancelLabel: t("Close")
        });
      }
    }

    refreshCurrentDictionaryInfo();
    const listView = make("div", "at-scroll", header, make("div", "at-rule", svg(GLOBE, 14)), dictionaryPacksInfo);

    const btnBack = makeRoundButton(t("Close dictionary editor"), "<path d='M15 5l-7 7 7 7'/>");
    btnBack.addEventListener("click", () => showDictionaryEditor(false));
    const entryCountLabel = make("small", "");
    const editorTitle = make("div", "at-cap", t("DICTIONARY EDITOR"), entryCountLabel);

    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.placeholder = t("Search…");
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    const hintDescription = document.createElement("div");
    hintDescription.className = "at-hint";
    hintDescription.textContent = t("One entry per line. Use the format: ");
    const em = document.createElement("em");
    em.textContent = "key = translation";
    hintDescription.append(em);

    const btnFindCandidates = makePillButton(t("Find untranslated text"));
    attachTooltip(btnFindCandidates, t("Scan the current Alchemy screen"), "top");

    const body = make("div", "at-body", make("div", "at-bar", btnBack, editorTitle, searchInput, btnFindCandidates), hintDescription);
    body.hidden = true;

    textarea = document.createElement("textarea");
    textarea.id = "alchemy-translate-textarea";
    textarea.spellcheck = false;
    function escapeRegExp(s) {
      return String(s || "").replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
    }

    function updateEntryCount() {
      const count = Object.keys(draftDict || {}).length;
      entryCountLabel.textContent = count === 1 ? t("1 entry") : tf("{n} entries", { n: count });
    }

    function renderTextarea() {
      const q = String(filterQuery || "").trim();
      draftDictBeforeTyping = { ...draftDict };

      if (candidateMode) {
        const re = q ? new RegExp(escapeRegExp(q), "i") : null;
        const visibleCandidates = pageCandidates.filter((candidate) =>
          !re || re.test(candidate.text)
        );

        currentFilteredKeys = [];
        visibleCandidateKeys = visibleCandidates.map((candidate) => candidate.normalized);
        textarea.readOnly = false;
        textarea.value = visibleCandidates
          .map((candidate) => candidate.text + " = " + (draftDict[candidate.normalized] || ""))
          .join("\n");
        entryCountLabel.textContent = "(" + visibleCandidates.length + ")";
        return;
      }

      if (!q) {
        currentFilteredKeys = null;
        textarea.readOnly = false;

        fullText = dictToLines(draftDict);
        textarea.value = fullText;

        updateEntryCount();
        return;
      }

      const re = new RegExp(escapeRegExp(q), "i");

      const lines = dictToLines(draftDict).split("\n");

      const filtered = lines.filter((line) => {
        const l = line.trim();
        if (!l) return false;
        if (l.startsWith("#")) return false;
        return re.test(line);
      });

      currentFilteredKeys = filtered
        .map((line) => {
          return parseLine(line)?.src || null;
        })
        .filter(Boolean);

      textarea.readOnly = false;
      textarea.value = filtered.join("\n");
      updateEntryCount();
    }

    renderTextarea();

    textarea.addEventListener("input", () => {
      const q = String(filterQuery || "").trim();

      const parsed = {};
      for (const line of String(textarea.value || "").split("\n")) {
        const entry = parseLine(line);
        if (!entry || !entry.dst) continue;

        parsed[entry.src] = entry.dst;
      }

      if (!candidateMode && !q) {
        draftDict = parsed;
      } else {
        // Only some lines are shown: start again from the whole dictionary at each key typed, so that the
        // unfinished words ("zebra o", "zebra on") are not kept.
        draftDict = { ...draftDictBeforeTyping };
        for (const k of (candidateMode ? visibleCandidateKeys : currentFilteredKeys) || []) delete draftDict[k];
        Object.assign(draftDict, parsed);
      }

      updateEntryCount();
      draftTextEditedByUser = true;
      setUnsavedChanges(true);
    });

    searchInput.addEventListener("input", () => {
      filterQuery = searchInput.value || "";
      renderTextarea();
    });

    btnFindCandidates.addEventListener("click", () => {
      if (candidateMode) {
        candidateMode = false;
        filterQuery = "";
        searchInput.value = "";
        searchInput.placeholder = t("Search…");
        btnFindCandidates.firstChild.nodeValue = t("Find untranslated text");
        hintDescription.firstChild.textContent = t("One entry per line. Use the format: ");
        em.style.display = "";
        renderTextarea();
        return;
      }

      pageCandidates = findPotentialTranslations(document.body);
      candidateMode = true;
      filterQuery = "";
      searchInput.value = "";
      searchInput.placeholder = t("Filter candidates…");
      btnFindCandidates.firstChild.nodeValue = t("Back to dictionary");
      em.style.display = "none";
      hintDescription.firstChild.textContent = pageCandidates.length
        ? t("Complete only the translations you want to add.")
        : t("No untranslated text was found on the current screen.");
      renderTextarea();
      textarea.focus();
    });

    body.append(textarea);

    const btnClose = makePillButton(t("Cancel"));
    const btnSave = makePillButton(t("Save"), "at-main");
    attachTooltip(btnSave, t("Save and close"), "top");
    btnSave.disabled = true;

    btnResetDictionary.addEventListener("click", () => {
      openConfirmDialog({
        title: t("Delete all modules"),
        message: t("This will delete every stored dictionary module and all dictionary metadata. A-Translator will remain installed."),
        confirmLabel: t("Delete all"),
        cancelLabel: t("Cancel"),
        danger: true
      }).then((ok) => {
        if (!ok) return;

        resetDictionary();
        draftDict = {};
        draftBaseDict = {};
        draftMeta = {};
        draftPacks = {};
        draftActivePackIds = [];
        draftTextIncludesUserPack = false;
        draftTextEditedByUser = false;
        changedPackIds.clear();
        deletedPackIds.clear();
        savedActivePackIdsSnapshot = serializePackIds([]);
        filterQuery = "";
        searchInput.value = "";
        refreshTextarea();
        refreshCurrentDictionaryInfo();
        setUnsavedChanges(false);
      });
    });

    const unsavedChangesLabel = make("div", "at-unsaved");
    const btnCloseWindow = makeRoundButton(t("Close"), "<circle cx='12' cy='12' r='10' fill='currentColor' stroke='none'/><path d='M9 9l6 6M15 9l-6 6' stroke='#16181d'/>");
    btnCloseWindow.classList.add("at-close");

    const footer = make("div", "at-footer", unsavedChangesLabel, btnClose, btnSave);
    panel.prepend(btnCloseWindow);
    panel.append(listView, body, footer, infoTip);
    overlay.append(panel);
    document.documentElement.appendChild(overlay);

    updateEntryCount();
    setUnsavedChanges(false);

    const close = () => {
      for (const b of [btnSave, btnEditDictionary, btnFindCandidates]) b.dispatchEvent(new Event("mouseleave")); // hides their tooltip
      overlay.remove();
    };

    async function requestClose() {
      if (!hasUnsavedChanges) {
        close();
        return;
      }

      const ok = await openConfirmDialog({
        title: t("Discard changes?"),
        message: t("You have unsaved changes. Close the editor without saving?"),
        confirmLabel: t("Discard"),
        cancelLabel: t("Cancel"),
        danger: true
      });

      if (ok) close();
    }

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) requestClose();
    });
    btnClose.addEventListener("click", requestClose);
    btnCloseWindow.addEventListener("click", requestClose);

function applyEditsFromTextarea() {
  const lines = String(textarea.value || "").split("\n");

  for (const line of lines) {
    const entry = parseLine(line);
    if (!entry) continue;
    const { src, dst } = entry;

    if (dst) {
      draftDict[src] = dst;
    } else if (!candidateMode) {
      delete draftDict[src];
    }
  }
}

btnSave.addEventListener("click", async () => {
      if (draftTextEditedByUser) applyEditsFromTextarea();

      // Many lines gone at once (text emptied or replaced by mistake): ask first.
      const storedPacks = loadDictionaryPacks();
      const alreadyRemoved = new Set(Object.values(storedPacks).flatMap(getRemovedKeys));
      const newlyRemoved = new Set([...Object.values(draftPacks).flatMap(getRemovedKeys), ...findRemovedKeys()]);
      const removedCount = [...newlyRemoved].filter((k) => !alreadyRemoved.has(k)).length;
      if (removedCount > 20) {
        const ok = await openConfirmDialog({
          title: t("Delete"),
          message: tf("{n} entries", { n: removedCount }),
          confirmLabel: t("Delete"),
          cancelLabel: t("Cancel"),
          danger: true
        });
        if (!ok) return;
      }

      commitTextEdits();
      removeMisreadUserEntries();

    for (const id of changedPackIds) {
      if (draftPacks[id]) saveDictionaryPackOnly({ ...draftPacks[id].meta, id }, draftPacks[id].entries);
    }
    if (deletedPackIds.size > 0) {
      const storedPacks = loadDictionaryPacks();
      for (const id of deletedPackIds) delete storedPacks[id];
      saveDictionaryPacks(storedPacks);
    }

    const savedLang = getDraftLang();
    draftPacks = loadDictionaryPacks();
    draftActivePackIds = draftEnabled
      ? normalizeActivePackIds(draftPacks, draftActivePackIds, savedLang)
      : [];
    saveActivePackIds(draftActivePackIds);
    rememberActiveStack();
    saveLastStacks(lastStacks);

    draftMeta = { ...(draftMeta || {}), lang: draftMeta?.lang || savedLang, dictVersion: draftMeta?.dictVersion || "1" };
    saveMeta(draftMeta);
    saveDictionary(compileActiveDictionary(draftPacks, draftActivePackIds));
    changedPackIds.clear();
    deletedPackIds.clear();
    savedActivePackIdsSnapshot = serializePackIds(draftActivePackIds);
    setUnsavedChanges(false);

    toggleCore(draftEnabled);
    applyTranslations();
    close();
  });

  overlay.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (openedMenu) closeMenu(true);
      else requestClose();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      btnSave.click();
      }
    });
  }

  // A newer version of an active dictionary exists on GitHub (red dot in the "apps" menu).
  function hasDictionaryUpdate() {
    return findDictionaryUpdates(loadDictionaryPacks(), loadActivePackIds(), loadUpdateCheck().dictionaries).size > 0;
  }

  function installShortcuts() {
    // Keyboard shortcut (works even without the "apps" menu): Alt+Shift+T.
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyT") {
          e.preventDefault();
          e.stopPropagation();
          // Window already open: the shortcut does nothing, so that nothing typed is lost.
          if (!document.getElementById("alchemy-translate-editor")) openEditor();
        }
      },
      true
    );

    // Context picker (Alt+Shift+C): click any text to copy its context (text, page, ancestors) to the clipboard, to write scoped entries.
    let picking = false, pickToast = null;
    const say = (msg, ms) => {
      if (!pickToast) {
        pickToast = document.createElement("div");
        pickToast.setAttribute("data-atx-ui", "1");
        pickToast.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:24px;transform:translateX(-50%);max-width:80vw;padding:10px 14px;border-radius:10px;background:#111;color:#fff;font:13px system-ui;box-shadow:0 4px 16px #0008;white-space:pre-wrap";
        document.documentElement.appendChild(pickToast);
      }
      pickToast.textContent = msg;
      pickToast.style.display = "block";
      clearTimeout(pickToast._t);
      if (ms) pickToast._t = setTimeout(() => { pickToast.style.display = "none"; }, ms);
    };
    const stopPicking = () => { picking = false; document.documentElement.style.cursor = ""; if (pickToast) pickToast.style.display = "none"; };
    const pickClick = (e) => {
      if (!picking) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      const el = e.target;
      const ctx = core.contextOf(el);
      const chain = [];
      for (let n = el, i = 0; n && n.nodeType === 1 && i < 6; n = n.parentElement, i++) {
        chain.push(n.tagName.toLowerCase() + (n.getAttribute("role") ? `[role=${n.getAttribute("role")}]` : "") + (n.getAttribute("data-testid") ? `[data-testid=${n.getAttribute("data-testid")}]` : "") + (n.getAttribute("aria-label") ? `[aria-label=${n.getAttribute("aria-label")}]` : ""));
      }
      const info = JSON.stringify({ text: String(el.textContent || "").trim().slice(0, 120), ...ctx, chain }, null, 1);
      stopPicking();
      const done = (ok) => say(ok ? t("Context copied to the clipboard: paste it in the chat.") : t("Copy failed: select the text below.") + "\n" + info, ok ? 4000 : 20000);
      try { navigator.clipboard.writeText(info).then(() => done(true), () => done(false)); } catch (_) { done(false); }
    };
    document.addEventListener("click", pickClick, true);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyC") {
          e.preventDefault(); e.stopPropagation();
          if (picking) { stopPicking(); return; }
          picking = true;
          document.documentElement.style.cursor = "crosshair";
          say(t("Context picker: click the text to inspect (Alt+Shift+C or Esc to cancel)."));
        } else if (picking && e.key === "Escape") { stopPicking(); }
      },
      true
    );
  }

  window.AlchemyTranslate = {
    openEditor,
    uninstall,
    debug: getDebugState,
    inspect: inspectPageText,
    findPotentialTranslations,
    apply: applyTranslations,
    context: (el) => core.contextOf(el)
  };
  // Shown once, under the Alchemy logo, to people who used A-Translator before: the round button is gone. Always in English.
  const KEY_WELCOME = "__alchemy_translate_welcome__";
  function showWelcomeOnce() {
    const done = () => { try { localStorage.setItem(KEY_WELCOME, "moved"); } catch (_) {} };
    try { if (localStorage.getItem(KEY_WELCOME) === "moved") return; } catch (_) { return; }
    if (!Object.keys(loadDictionaryPacks()).length) { done(); return; } // new user: nothing has moved
    const timer = setInterval(() => {
      const logo = document.querySelector('button[aria-haspopup="menu"]:has(svg[viewBox="0 0 54 32"])');
      // Never over a game being played, nor over our own window
      if (!logo || /\/play\b/.test(location.pathname) || document.getElementById("alchemy-translate-editor")) return;
      const at = logo.getBoundingClientRect();
      // Nor over the logo menu when it is already open
      if (document.elementFromPoint(at.left + 20, at.bottom + 40)?.closest('[data-id="context-menu-container"], [data-id="context-menu"]')) return;
      clearInterval(timer);

      const make = (tag, css, text) => { const n = document.createElement(tag); n.style.cssText = css; if (text) n.textContent = text; return n; };

      const note = make("div", "position:fixed;z-index:2147483000;display:block;box-sizing:border-box;width:340px;max-width:calc(100vw - 24px);padding:16px;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:#1f2126;color:#fff;font:500 13px/1.45 Nominee,system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5)");
      note.id = "alchemy-translate-welcome";
      note.setAttribute("data-atx-ui", "1");
      note.setAttribute("role", "status");
      note.style.top = at.bottom + 12 + "px";
      note.style.left = Math.max(12, Math.min(at.left, innerWidth - 352)) + "px";
      const close = () => { note.remove(); logo.removeEventListener("click", close); done(); };
      const okButton = make("button", "display:block;margin:12px 0 0;border:0;height:32px;padding:0 16px;border-radius:99px;background:#fff;color:#8a6c3c;font:700 12px/1 Nominee,system-ui,sans-serif;cursor:pointer", "Got it");
      okButton.addEventListener("click", close);
      logo.addEventListener("click", close);
      note.append(make("div", "display:block;font-weight:700;color:#c4b998", "A-Translator has moved!"),
        make("div", "display:block;margin-top:4px", "Open the Alchemy menu, then A-Toolbox."), okButton);
      document.body.append(note);
    }, 1000);
  }

  installShortcuts();
  showWelcomeOnce();
  // Position of the floating button of the versions before 2.7
  try { localStorage.removeItem("__alchemy_translate_btn_pos__"); localStorage.removeItem(KEY_AUTO_SYSTEM); } catch (_) {}
  myApps.update("a-translator", { open: openEditor, badge: hasDictionaryUpdate });
  watchGameSystem();
  setTimeout(checkDictionaryUpdates, 5000);
  setInterval(checkDictionaryUpdates, 15 * 60 * 1000);
})();
