// ==UserScript==
// @name         A-Smith
// @namespace    https://github.com/BriocheMasquee
// @version      1.0.0
// @description  Dice formulas for the systems you build in Alchemy VTT: ready-made recipes, and a reader that explains and mends them
// @author       Brioche Masquée
// @match        https://app.alchemyrpg.com/*
// @run-at       document-end
// @inject-into  page
// @grant        none
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-smith.user.js
// @updateURL    https://raw.githubusercontent.com/BriocheMasquee/a-toolbox/main/userscript/a-smith.user.js
// ==/UserScript==

// Unofficial, fan-made script, not affiliated with Arboreal, LLC.
// It reads the formula fields open on screen and, when Alchemy has them at hand, the names of the attributes, skills and trackers of the character being edited.
// It sends nothing anywhere, and writes in a formula field of Alchemy only when you press the button for it. The formulas you keep stay in the local storage of this browser (or of the desktop app).

(() => {
  "use strict";
  if (window.__A_SMITH__) return; // already loaded, by another userscript manager or by a launcher
  window.__A_SMITH__ = true;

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
  const VERSION = "1.0.0";

  // ---------- Language: the one A-Translator displays, otherwise the browser's. build.py adds the texts other than French and English, from src/translations.json ----------
  const LANG = (() => {
    let l = "";
    try { l = JSON.parse(localStorage.getItem("__alchemy_translate_dict_meta__"))?.lang || ""; } catch (_) {}
    l = (l || navigator.language || "").slice(0, 2).toLowerCase();
    return ["fr", "es", "nl", "pl", "pt"].includes(l) ? l : "en";
  })();
  const T = (fr, en, es = en, nl = en, pl = en, pt = en) => ({ fr, es, nl, pl, pt })[LANG] ?? en;

  const ANVIL = "<path d='M8.5 5H21v3c-3.6 0-5.5 1.6-5.5 4 0 2.2 1.2 3.3 3.5 4v3H7v-3c2.3-.7 3.5-1.8 3.5-4C6.3 12 3 10 2 6.5h6.5z'/>";
  if (!myApps.start({ id: "a-smith", name: "A-Smith", version: VERSION, color: "#b4602a", note: T("Création de système", "System creation", "Creación de sistema", "Systeemcreatie", "Tworzenie systemu", "Criação de sistema"), icon: ANVIL })) return; // switched off by the user

  // ---------- The reader: what a roll formula says, what is wrong in it, and how to write it ----------
  // readFormula(text, names, lang) => { pieces: [{ from, to, kind, say }], sentence, problems: [{ from, to, level, say, fix }], label }
  // level: "error" (the roll is wrong or fails) or "warn" (probably not what you want). fix: [from, to, new text].
  // names: { attributes, skills, trackers, dice }, each a list of names, or missing when unknown: then no name is judged. follows: the formula of a reroll.
  // The references in square brackets are read as Alchemy 1.51 reads them (its own patterns, first "]" and first "}" included).
  function readFormula(text, names = {}, lang = "fr") {
    const L = (fr, en, es = en, nl = en, pl = en, pt = en) => ({ fr, es, nl, pl, pt })[lang] ?? en; // build.py adds the other languages, from src/translations.json
    const pieces = [], problems = [];
    const piece = (from, to, kind, say) => { pieces.push({ from, to, kind, say }); };
    const wrong = (from, to, say, fix, level = "error") => { if (!problems.some((p) => p.from === from && p.say === say)) problems.push({ from, to, level, say, fix: fix || null }); };
    const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
    const q = (s) => L(`«\u00a0${s}\u00a0»`, `“${s}”`, `«${s}»`, `“${s}”`, `„${s}”`, `“${s}”`);
    function distance(a, b) {
      let before = null, row = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (before && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1); } before = row; row = next; } // two letters swapped count as one slip
      return row[b.length];
    }
    const nearest = (word, list) => {
      const w = plain(word), far = Math.min(2, Math.floor(w.length / 3));
      const found = list.map((x) => [distance(w, plain(x)), x]).sort((a, b) => a[0] - b[0])[0];
      return found && found[0] <= far ? found[1] : "";
    };

    // ----- References in square brackets -----
    const FLAGS = { useModifier: 1, useAttachedAttribute: 1, useAttachedAttributeMod: 1, useMaximum: 1, roundUp: 1, roundDown: 1, countUnique: 1, expand: 1 };
    const OPTIONS = {
      attribute: ["useModifier", "name"], skill: ["useModifier", "useAttachedAttribute", "useAttachedAttributeMod", "name"],
      tracker: ["useMaximum", "roundUp", "roundDown", "type", "countTag", "countUnique", "name"], sheetdata: ["useMaximum", "defaultValue", "name"],
      prompt: ["name", "id", "min", "max", "default", "expand", "useModifier", "useAttachedAttribute", "useAttachedAttributeMod"],
      current: ["useModifier", "useAttachedAttribute", "useAttachedAttributeMod"]
    };
    const CALLS = ["attribute", "skill", "tracker", "sheetdata", "prompt", "current", "currentMod"];
    const quoteKeys = (s) => s.split(/("(?:[^"\\]|\\.)*")/g).map((x, i) => (i % 2 ? x : x.replace(/(\w+)\s*:/g, '"$1":'))).join("");
    const readOptions = (s) => { try { const v = JSON.parse(quoteKeys(s)); return v && typeof v === "object" ? v : null; } catch (_) { return null; } };
    function mendOptions(s) {
      let x = s.replace(/[“”«»„]/g, '"').replace(/"\u00a0|\u00a0"/g, '"').replace(/'([^'"]*)'/g, '"$1"').replace(/,\s*}/g, "}").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false").replace(/(\w+)\s*=\s*/g, "$1: ");
      if (readOptions(x)) return x;
      x = x.replace(/(\w+\s*:\s*)([^",{}[\]]+?)(\s*[,}])/g, (all, key, value, end) => (/^(true|false|null|-?\d+(\.\d+)?)$/.test(value.trim()) ? all : `${key}"${value.trim()}"${end}`));
      return readOptions(x) ? x : "";
    }
    // from, to: the whole reference, brackets included. inside: where its content starts
    function reference(from, to, inside, content) {
      const node = { t: "ref", from, to, call: "", name: "", options: {} };
      const bare = content.trim(), at = inside + content.indexOf(bare);
      const done = (say) => { piece(from, to, "ref", say); return node; };
      const failed = () => { node.broken = true; return done(L("Alchemy ne peut pas lire cette référence", "Alchemy cannot read this reference", "Alchemy no puede leer esta referencia", "Alchemy kan deze verwijzing niet lezen", "Alchemy nie może odczytać tego odwołania", "O Alchemy não consegue ler esta referência")); };
      if (!bare) { wrong(from, to, L("Ces crochets sont vides : Alchemy compte 0.", "These brackets are empty: Alchemy counts 0.", "Estos corchetes están vacíos: Alchemy cuenta 0.", "Deze haken zijn leeg: Alchemy telt 0.", "Te nawiasy są puste: Alchemy liczy 0.", "Estes colchetes estão vazios: o Alchemy conta 0."), null); node.broken = true; return done(L("vide", "empty", "vacío", "leeg", "puste", "vazio")); }
      if (bare !== content) wrong(from, to, L("Pas d’espace juste après « [ » ni juste avant « ] » : Alchemy ne reconnaît plus la référence.", "No space right after “[” or before “]”: Alchemy no longer recognises the reference.", "Sin espacio justo después de «[» ni antes de «]»: Alchemy deja de reconocer la referencia.", "Geen spatie direct na “[” of voor “]”: Alchemy herkent de verwijzing dan niet meer.", "Bez spacji zaraz po „[” i przed „]”: inaczej Alchemy nie rozpozna odwołania.", "Sem espaço logo depois de “[” nem antes de “]”: o Alchemy deixa de reconhecer a referência."), [inside, inside + content.length, bare]);
      if (/^~\$current\b/i.test(bare)) return reference(from, to, at + 1, bare.slice(1)); // an older way, still found in official systems
      if (bare[0] !== "$") {
        const call = /^(attribute|skill|tracker|sheetdata|prompt|current(?:Mod)?)(?=\(|$)/i.exec(bare);
        if (call) { wrong(from, to, L("Il manque le signe « $ » juste après le crochet.", "The “$” sign is missing right after the bracket.", "Falta el signo «$» justo después del corchete.", "Het teken “$” ontbreekt direct na de haak.", "Brakuje znaku „$” zaraz po nawiasie.", "Falta o sinal “$” logo depois do colchete."), [at, at, "$"]); return failed(); }
        // The older way, [Strength] or [~Athletics] or [Strength mod]: still read by Alchemy
        const skill = bare[0] === "~", word = bare.replace(/^~/, ""), mod = /(_modifier|_mod|modifier|mod)$/i.exec(word);
        Object.assign(node, { call: skill ? "skill" : "attribute", old: true, name: (mod ? word.slice(0, -mod[0].length) : word).trim(), options: mod ? { useModifier: true } : {} });
        const all = names.attributes && names.skills ? [...names.attributes, ...names.skills] : null;
        if (/[()[\]{}$]/.test(word)) { wrong(from, to, L("Cette référence n’est pas reconnue. Exemple : [$attribute(force)].", "This reference is not recognised. Example: [$attribute(strength)].", "Esta referencia no se reconoce. Ejemplo: [$attribute(fuerza)].", "Deze verwijzing wordt niet herkend. Voorbeeld: [$attribute(kracht)].", "To odwołanie nie jest rozpoznawane. Przykład: [$attribute(siła)].", "Esta referência não é reconhecida. Exemplo: [$attribute(força)]."), null); return failed(); }
        if (all && !all.some((x) => x.toLowerCase() === node.name.toLowerCase())) {
          const near = nearest(node.name, all);
          wrong(from, to, L(`Aucune caractéristique ni compétence ne s’appelle ${q(node.name)} sur cette fiche.`, `No attribute or skill is called ${q(node.name)} on this sheet.`, `Ningún atributo ni habilidad se llama ${q(node.name)} en esta ficha.`, `Geen attribuut of vaardigheid heet ${q(node.name)} op dit blad.`, `Żaden atrybut ani umiejętność nie nazywa się ${q(node.name)} na tej karcie.`, `Nenhum atributo nem habilidade se chama ${q(node.name)} nesta ficha.`), near ? [from, to, `[$${(names.attributes).includes(near) ? "attribute" : "skill"}(${near})]`] : null);
        }
        return done(np(node) + L(" (écriture ancienne, toujours lue)", " (older way of writing, still read)", " (forma antigua, todavía se lee)", " (oudere schrijfwijze, wordt nog gelezen)", " (starszy zapis, nadal odczytywany)", " (forma antiga, ainda é lida)"));
      }
      const m = /^\$(\w*)(\s*)([\s\S]*)$/.exec(bare);
      let call = CALLS.find((c) => c.toLowerCase() === m[1].toLowerCase());
      if (!call) {
        const near = nearest(m[1], CALLS);
        wrong(from, to, L(`Alchemy ne connaît pas ${q("$" + m[1])} : il compte 0.`, `Alchemy does not know ${q("$" + m[1])}: it counts 0.`, `Alchemy no conoce ${q("$" + m[1])}: cuenta 0.`, `Alchemy kent ${q("$" + m[1])} niet: het telt 0.`, `Alchemy nie zna ${q("$" + m[1])}: liczy 0.`, `O Alchemy não conhece ${q("$" + m[1])}: ele conta 0.`), near ? [at + 1, at + 1 + m[1].length, near] : null);
        return failed();
      }
      node.call = call;
      const rest = m[3], restAt = at + 1 + m[1].length + m[2].length;
      if (m[2] && rest) wrong(from, to, L(`Pas d’espace entre ${q("$" + call)} et la parenthèse.`, `No space between ${q("$" + call)} and the bracket.`, `Sin espacio entre ${q("$" + call)} y el paréntesis.`, `Geen spatie tussen ${q("$" + call)} en het haakje.`, `Bez spacji między ${q("$" + call)} a nawiasem.`, `Sem espaço entre ${q("$" + call)} e o parêntese.`), [restAt - m[2].length, restAt, ""]);
      if (!rest) {
        if (/^(attribute|skill|tracker|sheetdata)$/.test(call)) { wrong(from, to, L(`Il manque le nom : [$${call}(nom)].`, `The name is missing: [$${call}(name)].`, `Falta el nombre: [$${call}(nombre)].`, `De naam ontbreekt: [$${call}(naam)].`, `Brakuje nazwy: [$${call}(nazwa)].`, `Falta o nome: [$${call}(nome)].`), null); return failed(); }
        return done(np(node));
      }
      if (rest[0] !== "(") { wrong(from, to, L("Il manque les parenthèses autour du nom.", "The name must be in round brackets.", "El nombre debe ir entre paréntesis.", "De naam moet tussen ronde haakjes staan.", "Nazwa musi być w nawiasie okrągłym.", "O nome deve ficar entre parênteses."), /^[\p{L}\d _-]+$/u.test(rest) ? [restAt, restAt + rest.length, `(${rest})`] : null); return failed(); }
      if (rest.slice(-1) !== ")") { wrong(from, to, L("Il manque la parenthèse fermante dans la référence.", "The closing bracket is missing in the reference.", "Falta el paréntesis de cierre en la referencia.", "Het sluithaakje ontbreekt in de verwijzing.", "W odwołaniu brakuje nawiasu zamykającego.", "Falta o parêntese de fechamento na referência."), rest.includes(")") ? null : [restAt + rest.length, restAt + rest.length, ")"]); return failed(); }
      const args = rest.slice(1, -1), cut = args.indexOf(","), rawName = cut < 0 ? args : args.slice(0, cut), nameAt = restAt + 1;
      const opts = cut < 0 ? "" : args.slice(cut + 1).trim(), optsAt = cut < 0 ? 0 : nameAt + cut + 1 + (args.slice(cut + 1).length - args.slice(cut + 1).trimStart().length);
      node.name = rawName.trim();
      const known = { attribute: names.attributes, skill: names.skills, tracker: names.trackers }[call];
      if (!node.name) { wrong(from, to, L("Il manque le nom entre les parenthèses.", "The name is missing between the brackets.", "Falta el nombre entre los paréntesis.", "De naam ontbreekt tussen de haakjes.", "Brakuje nazwy w nawiasie.", "Falta o nome entre os parênteses."), null); return failed(); }
      if (/^["'“«].*["'”»]$/.test(node.name)) { wrong(from, to, L("Le nom s’écrit sans guillemets.", "The name is written without quotation marks.", "El nombre se escribe sin comillas.", "De naam schrijf je zonder aanhalingstekens.", "Nazwę zapisuje się bez cudzysłowu.", "O nome é escrito sem aspas."), [nameAt, nameAt + rawName.length, node.name.slice(1, -1).trim()]); return failed(); }
      if (/\)/.test(args.split("{")[0])) { wrong(from, to, L("Alchemy ne sait pas lire un nom qui contient une parenthèse. Il faut le renommer sur la fiche.", "Alchemy cannot read a name with a round bracket in it. It has to be renamed on the sheet.", "Alchemy no puede leer un nombre que contiene un paréntesis. Hay que cambiarlo en la ficha.", "Alchemy kan een naam met een rond haakje niet lezen. Hernoem hem op het blad.", "Alchemy nie może odczytać nazwy z nawiasem okrągłym. Trzeba ją zmienić na karcie.", "O Alchemy não consegue ler um nome que contém um parêntese. É preciso renomeá-lo na ficha."), null); return failed(); }
      if (opts) {
        if (!/^\{[^}]+\}$/.test(opts)) {
          const mended = /^[\w\s]+[:=]/.test(opts) || /^\{[^}]*$/.test(opts) ? mendOptions(opts[0] === "{" ? opts + "}" : `{${opts}}`) : "";
          if (!mended && known?.some((x) => x.toLowerCase() === args.trim().toLowerCase())) wrong(from, to, L("Alchemy ne sait pas lire un nom qui contient une virgule. Il faut le renommer sur la fiche.", "Alchemy cannot read a name with a comma in it. It has to be renamed on the sheet.", "Alchemy no puede leer un nombre que contiene una coma. Hay que cambiarlo en la ficha.", "Alchemy kan een naam met een komma niet lezen. Hernoem hem op het blad.", "Alchemy nie może odczytać nazwy z przecinkiem. Trzeba ją zmienić na karcie.", "O Alchemy não consegue ler um nome que contém uma vírgula. É preciso renomeá-lo na ficha."), null);
          else wrong(from, to, L("Après la virgule, les options s’écrivent entre accolades, par exemple {useModifier: true}.", "After the comma, options go in curly brackets, for example {useModifier: true}.", "Después de la coma, las opciones van entre llaves, por ejemplo {useModifier: true}.", "Na de komma staan de opties tussen accolades, bijvoorbeeld {useModifier: true}.", "Po przecinku opcje podaje się w nawiasach klamrowych, na przykład {useModifier: true}.", "Depois da vírgula, as opções ficam entre chaves, por exemplo {useModifier: true}."), mended ? [optsAt, optsAt + opts.length, mended] : null);
          return failed();
        }
        const read = readOptions(opts);
        if (!read) {
          const mended = mendOptions(opts);
          wrong(from, to, L("Alchemy ne peut pas lire ces options et les ignore. Un texte s’écrit entre guillemets droits : {name: \"Bonus\"}.", "Alchemy cannot read these options and ignores them. Text goes in straight double quotes: {name: \"Bonus\"}.", "Alchemy no puede leer estas opciones y las ignora. Los textos van entre comillas rectas dobles: {name: \"Bonificador\"}.", "Alchemy kan deze opties niet lezen en negeert ze. Tekst staat tussen rechte dubbele aanhalingstekens: {name: \"Bonus\"}.", "Alchemy nie może odczytać tych opcji i je pomija. Tekst podaje się w prostych podwójnych cudzysłowach: {name: \"Premia\"}.", "O Alchemy não consegue ler estas opções e as ignora. Os textos ficam entre aspas duplas retas: {name: \"Bônus\"}."), mended ? [optsAt, optsAt + opts.length, mended] : null);
        } else {
          node.options = read;
          for (const key of Object.keys(read)) {
            const allowed = OPTIONS[call] || [];
            if (!allowed.includes(key)) {
              const near = nearest(key, allowed), k = text.indexOf(key, optsAt);
              wrong(from, to, L(`L’option ${q(key)} n’existe pas ici.`, `There is no ${q(key)} option here.`, `La opción ${q(key)} no existe aquí.`, `De optie ${q(key)} bestaat hier niet.`, `Opcja ${q(key)} tutaj nie istnieje.`, `A opção ${q(key)} não existe aqui.`), near && k >= 0 ? [k, k + key.length, near] : null, "warn");
            } else if (FLAGS[key] && typeof read[key] !== "boolean") {
              const k = text.indexOf(key, optsAt), v = /^"?\w+"?\s*:\s*("[^"]*"|[^,}]*)/.exec(text.slice(k));
              wrong(from, to, L(`L’option ${q(key)} attend true ou false, sans guillemets.`, `The ${q(key)} option takes true or false, without quotes.`, `La opción ${q(key)} espera true o false, sin comillas.`, `De optie ${q(key)} verwacht true of false, zonder aanhalingstekens.`, `Opcja ${q(key)} przyjmuje true lub false, bez cudzysłowu.`, `A opção ${q(key)} espera true ou false, sem aspas.`), v ? [k, k + v[0].length, `${key}: ${/^(false|0|non|no)$/i.test(String(read[key])) ? "false" : "true"}`] : null, "warn");
            }
          }
          if (typeof read.min === "number" && typeof read.max === "number" && read.min > read.max) wrong(from, to, L("Le minimum demandé est plus grand que le maximum.", "The minimum asked is above the maximum.", "El mínimo pedido es mayor que el máximo.", "Het gevraagde minimum is hoger dan het maximum.", "Podane minimum jest większe od maksimum.", "O mínimo pedido é maior que o máximo."), null, "warn");
        }
      }
      if (call === "prompt" && !/^(value|skill|attribute)$/i.test(node.name)) {
        const near = nearest(node.name, ["value", "skill", "attribute"]);
        wrong(from, to, L("$prompt demande une valeur (value), une compétence (skill) ou une caractéristique (attribute). Le titre de la question va dans l’option name.", "$prompt asks for a value, a skill or an attribute. The title of the question goes in the name option.", "$prompt pide un valor (value), una habilidad (skill) o un atributo (attribute). El título de la pregunta va en la opción name.", "$prompt vraagt een waarde (value), een vaardigheid (skill) of een attribuut (attribute). De titel van de vraag komt in de optie name.", "$prompt pyta o wartość (value), umiejętność (skill) lub atrybut (attribute). Tytuł pytania podaje się w opcji name.", "$prompt pede um valor (value), uma habilidade (skill) ou um atributo (attribute). O título da pergunta fica na opção name."), near ? [nameAt, nameAt + rawName.length, near] : opts ? null : [nameAt, nameAt + rawName.length, `value, {name: "${node.name.replace(/"/g, "")}"}`], "warn");
      }
      if (call === "current" && !/^(skill|attribute)$/i.test(node.name)) { wrong(from, to, L("$current n’accepte que skill ou attribute entre parenthèses.", "$current only takes skill or attribute in the brackets.", "$current solo admite skill o attribute entre paréntesis.", "$current neemt alleen skill of attribute tussen de haakjes.", "$current przyjmuje w nawiasie tylko skill lub attribute.", "$current só aceita skill ou attribute entre parênteses."), null); return failed(); }
      if (known && !known.some((x) => x.toLowerCase() === node.name.toLowerCase())) {
        const what = { attribute: L("Aucune caractéristique", "No attribute", "Ningún atributo", "Geen attribuut", "Żaden atrybut", "Nenhum atributo"), skill: L("Aucune compétence", "No skill", "Ninguna habilidad", "Geen vaardigheid", "Żadna umiejętność", "Nenhuma habilidade"), tracker: L("Aucun tracker", "No tracker", "Ningún tracker", "Geen tracker", "Żaden tracker", "Nenhum marcador") }[call];
        const other = ["attribute", "skill", "tracker"].find((c) => c !== call && (names[c + "s"] || []).some((x) => x.toLowerCase() === node.name.toLowerCase()));
        const near = nearest(node.name, known), callAt = at + 1;
        const say = names.everywhere ? L(`${what} ne s’appelle ${q(node.name)} dans ce système : Alchemy compte 0.`, `${what} is called ${q(node.name)} in this system: Alchemy counts 0.`, `${what} se llama ${q(node.name)} en este sistema: Alchemy cuenta 0.`, `${what} heet ${q(node.name)} in dit systeem: Alchemy telt 0.`, `${what} nie nazywa się ${q(node.name)} w tym systemie: Alchemy liczy 0.`, `${what} se chama ${q(node.name)} neste sistema: o Alchemy conta 0.`) : L(`${what} ne s’appelle ${q(node.name)} sur cette fiche : Alchemy compte 0.`, `${what} is called ${q(node.name)} on this sheet: Alchemy counts 0.`, `${what} se llama ${q(node.name)} en esta ficha: Alchemy cuenta 0.`, `${what} heet ${q(node.name)} op dit blad: Alchemy telt 0.`, `${what} nie nazywa się ${q(node.name)} na tej karcie: Alchemy liczy 0.`, `${what} se chama ${q(node.name)} nesta ficha: o Alchemy conta 0.`);
        const kind = { attribute: L("une caractéristique", "an attribute", "un atributo", "een attribuut", "atrybut", "um atributo"), skill: L("une compétence", "a skill", "una habilidad", "een vaardigheid", "umiejętność", "uma habilidade"), tracker: L("un tracker", "a tracker", "un tracker", "een tracker", "tracker", "um marcador") };
        wrong(from, to, other ? say + L(` C’est ${kind[other]}.`, ` It is ${kind[other]}.`, ` Es ${kind[other]}.`, ` Het is ${kind[other]}.`, ` To jest ${kind[other]}.`, ` É ${kind[other]}.`) : say, other ? [callAt, callAt + m[1].length, other] : near ? [nameAt, nameAt + rawName.length, near] : null);
      }
      return done(np(node));
    }

    // ----- Reading from left to right -----
    let i = 0;
    const SPACE = /[\s\u00a0\u202f]/;
    const skip = () => { while (i < text.length && SPACE.test(text[i])) i++; };
    const SIGN = { "+": "+", "-": "-", "−": "-", "–": "-", "—": "-", "*": "*", "×": "*", "·": "*", "/": "/", "÷": "/", "%": "%", "^": "^" };
    const sign = (min) => {
      skip();
      const c = text[i], s = SIGN[c];
      if (!s || (min === 1 ? !"+-".includes(s) : "+-".includes(s))) return "";
      if (c !== s) wrong(i, i + 1, L(`Alchemy ne connaît pas le signe ${q(c)}. Écrivez ${q(s)}.`, `Alchemy does not know the ${q(c)} sign. Write ${q(s)}.`, `Alchemy no conoce el signo ${q(c)}. Escriba ${q(s)}.`, `Alchemy kent het teken ${q(c)} niet. Schrijf ${q(s)}.`, `Alchemy nie zna znaku ${q(c)}. Wpisz ${q(s)}.`, `O Alchemy não conhece o sinal ${q(c)}. Escreva ${q(s)}.`), [i, i + 1, s]);
      return s;
    };
    function compare() {
      skip();
      const m = /^(>=|<=|=>|=<|==|!=|<>|≥|≤|≠|>|<|=)/.exec(text.slice(i));
      if (!m) return null;
      const good = { "=>": ">=", "=<": "<=", "==": "=", "≥": ">=", "≤": "<=", "≠": "!=" }[m[1]];
      if (good) wrong(i, i + m[1].length, L(`La comparaison s’écrit ${q(good)}.`, `The comparison is written ${q(good)}.`, `La comparación se escribe ${q(good)}.`, `De vergelijking schrijf je als ${q(good)}.`, `Porównanie zapisuje się jako ${q(good)}.`, `A comparação se escreve ${q(good)}.`), [i, i + m[1].length, good]);
      const at = i; i += m[1].length;
      return { op: good || m[1], from: at, to: i };
    }
    const AGAINST = { ">=": L("supérieur ou égal à", "at least", "mayor o igual que", "minstens", "co najmniej", "maior ou igual a"), "<=": L("inférieur ou égal à", "at most", "menor o igual que", "hoogstens", "co najwyżej", "menor ou igual a"), ">": L("strictement supérieur à", "above", "mayor que", "meer dan", "więcej niż", "maior que"), "<": L("strictement inférieur à", "below", "menor que", "minder dan", "mniej niż", "menor que"), "=": L("égal à", "exactly", "igual a", "precies", "dokładnie", "igual a"), "!=": L("différent de", "anything but", "distinto de", "alles behalve", "≠", "diferente de"), "<>": L("différent de", "anything but", "distinto de", "alles behalve", "≠", "diferente de") };
    // "à le" becomes "au", and the like
    const SHORT = { fr: [["à le", "au"], ["de le", "du"], ["de un", "d’un"]], es: [["a el", "al"], ["de el", "del"]], pt: [["a o", "ao"], ["a a", "à"], ["de o", "do"], ["de a", "da"]] }[lang] || [];
    const short = (said) => SHORT.reduce((x, [long, brief]) => x.replace(new RegExp(`(^| )${long} `), `$1${brief} `), said);
    const against = (op, n) => short(`${AGAINST[op]} ${n}`);

    function whole() { // a sum, and perhaps a comparison
      const left = sum(), c = compare();
      if (!c) return left;
      const pools = countedPools(left, c);
      if (pools) return pools;
      const right = sum();
      piece(c.from, c.to, "compare", left.t === "broken" ? L("comparaison", "comparison", "comparación", "vergelijking", "porównanie", "comparação") : L("compare au seuil : ", "compares with the target: ", "compara con el objetivo: ", "vergelijkt met het doel: ", "porównuje z progiem: ", "compara com o alvo: ") + against(c.op, L("ce qui suit", "what follows", "lo que sigue", "wat volgt", "to, co następuje", "o que vem a seguir")) + (left.t === "op" ? L(". Le succès tient compte de tout, mais la carte du chat n’affiche que la somme des dés", ". The success counts everything, but the chat card only shows the sum of the dice", ". El éxito lo tiene todo en cuenta, pero la tarjeta del chat solo muestra la suma de los dados", ". Het succes telt alles mee, maar de chatkaart toont alleen de som van de dobbelstenen", ". Sukces uwzględnia wszystko, ale karta na czacie pokazuje tylko sumę kości", ". O sucesso leva tudo em conta, mas o cartão do chat só mostra a soma dos dados") : ""));
      const node = { t: "compare", from: left.from, to: right.to, op: c.op, left, right, extra: [] };
      afterTarget(node);
      judge(node, c);
      const more = compare();
      if (more) { wrong(more.from, more.to, L("Une seule comparaison est possible par jet.", "Only one comparison per roll.", "Solo se puede hacer una comparación por tirada.", "Er kan maar één vergelijking per worp zijn.", "W jednym rzucie możliwe jest tylko jedno porównanie.", "Só é possível uma comparação por rolagem."), null); sum(); }
      return node;
    }
    // 3c(Base)>=6+2c(Stress)>=6: several pools, each with its own target, their successes added up. Tried in Alchemy 1.51 on January 1st, 2027
    function countedPools(left, c) {
      if (!/^(dice|custom)$/.test(left.t)) return null;
      const back = [i, pieces.length, problems.length], parts = [{ left, op: c.op, from: c.from, to: c.to, right: atom() }];
      let counted = 1;
      for (;;) {
        skip();
        const at = i, take = text[i] === "-";
        if (text[i] !== "+" && !take) break;
        i++; skip();
        if (i >= text.length) { counted = 0; break; }
        const more = single(), d = compare();
        if (d && !/^(dice|custom)$/.test(more.t)) { counted = 0; break; }
        piece(at, at + 1, "sign", take ? L("on retire", "take away", "se resta", "aftrekken", "odejmij", "subtrai") : L("on ajoute", "add", "se suma", "optellen", "dodaj", "soma"));
        parts.push(d ? { left: more, take, op: d.op, from: d.from, to: d.to, right: atom() } : { plus: more, take });
        if (d) counted++;
      }
      if (counted < 2) { i = back[0]; pieces.length = back[1]; problems.length = back[2]; return null; }
      for (const p of parts) if (p.op) piece(p.from, p.to, "compare", L("compte les succès : ", "counts the successes: ", "cuenta los éxitos: ", "telt de successen: ", "liczy sukcesy: ", "conta os sucessos: ") + against(p.op, "…"));
      return { t: "pools", from: left.from, to: i, parts };
    }
    // Glued to the target: 6d6>=5f=1 (failures), 6d6>=4>=6:2 (a 6 counts double), 6d10>=8!>=10 (exploding, said after the target)
    function afterTarget(node) {
      // After any of these, +2 no longer belongs to the target: two automatic successes
      const more = () => { if (!/^\+(\d+(?![\dd%])|\[[^\]]*\](?![dc]))/.test(text.slice(i))) return; const at = i; i++; const n = atom(), plus = L(`succès d’office : ${np(n)}`, `automatic successes: ${np(n)}`, `éxitos automáticos: ${np(n)}`, `automatische successen: ${np(n)}`, `automatyczne sukcesy: ${np(n)}`, `sucessos automáticos: ${np(n)}`); piece(at, i, "mod", plus); node.extra.push(plus); node.to = i; };
      for (;;) {
        const s = text.slice(i), start = i;
        const on = (m, a = 1) => against(m[a] || "=", m[a + 1]);
        let m, say;
        // 2d20<=12<=[$skill(X)]:2, the focus of the 2d20 games: the second value may come from the sheet
        if ((m = /^(>=|<=|>|<|=)(?=\[[^\]]*\]:\d)/.exec(s))) {
          i += m[0].length; const edge = atom(), n = /^:\d+/.exec(text.slice(i))?.[0];
          if (!n) { i = start; break; }
          i += n.length; say = L(`chaque dé ${against(m[1], np(edge))} compte ${n.slice(1)} succès`, `each die that is ${against(m[1], np(edge))} counts as ${n.slice(1)} successes`, `cada dado ${against(m[1], np(edge))} cuenta como ${n.slice(1)} éxitos`, `elke dobbelsteen met ${against(m[1], np(edge))} telt als ${n.slice(1)} successen`, `każda kość z wynikiem ${against(m[1], np(edge))} daje tyle sukcesów: ${n.slice(1)}`, `cada dado ${against(m[1], np(edge))} conta como ${n.slice(1)} sucessos`);
          piece(start, start + m[0].length, "mod", say); piece(i - n.length, i, "mod", say); node.extra.push(say); node.to = i; more(); continue;
        }
        if ((m = /^f(>=|<=|>|<|=)?(\d+)/.exec(s))) say = L(`chaque dé ${on(m)} retire un succès`, `each die that is ${on(m)} takes a success away`, `cada dado ${on(m)} quita un éxito`, `elke dobbelsteen met ${on(m)} haalt een succes weg`, `każda kość z wynikiem ${on(m)} odbiera jeden sukces`, `cada dado ${on(m)} retira um sucesso`);
        else if ((m = /^(>=|<=|>|<|=)(\d+):(\d+)/.exec(s))) say = L(`chaque dé ${on(m)} compte ${m[3]} succès`, `each die that is ${on(m)} counts as ${m[3]} successes`, `cada dado ${on(m)} cuenta como ${m[3]} éxitos`, `elke dobbelsteen met ${on(m)} telt als ${m[3]} successen`, `każda kość z wynikiem ${on(m)} daje tyle sukcesów: ${m[3]}`, `cada dado ${on(m)} conta como ${m[3]} sucessos`);
        else if ((m = /^!(?:(>=|<=|>|<|=)?(\d+))?/.exec(s))) say = m[2] ? L(`chaque dé ${on(m)} en fait lancer un autre`, `each die that is ${on(m)} rolls another one`, `cada dado ${on(m)} hace lanzar otro`, `elke dobbelsteen met ${on(m)} laat er nog een werpen`, `za każdą kość z wynikiem ${on(m)} rzuca się kolejną`, `cada dado ${on(m)} faz rolar mais um`) : L("chaque dé au maximum en fait lancer un autre", "each die at the maximum rolls another one", "cada dado en el máximo hace lanzar otro", "elke dobbelsteen op het maximum laat er nog een werpen", "za każdą kość z maksimum rzuca się kolejną", "cada dado no máximo faz rolar mais um");
        else break;
        // f=0 touches no die: it only parts the target from the automatic successes, 4d6>=5f=0+2
        const idle = /^f=?0$/.test(m[0]); if (idle) say = L("sépare le seuil des succès d’office", "parts the target from the automatic successes", "separa el objetivo de los éxitos automáticos", "scheidt het doel van de automatische successen", "oddziela próg od automatycznych sukcesów", "separa o alvo dos sucessos automáticos");
        i += m[0].length; piece(start, i, "mod", say); if (!idle) node.extra.push(say); node.to = i;
        more();
      }
    }
    const src = (n) => text.slice(n.from, n.to);
    const dropsDice = (n) => n.t === "op" ? (n.op === "-" && hasDice(n.left) && hasDice(n.right)) || dropsDice(n.left) || dropsDice(n.right) : false;
    const diceIn = (n) => !n ? [] : n.t === "dice" ? [n] : [n.left, n.right, n.inner, ...(n.items || [])].flatMap(diceIn);
    const hasDice = (n) => !!n && (n.t === "dice" || n.t === "custom" || [n.left, n.right, n.inner, ...(n.items || [])].some(hasDice));
    const keeps = (d) => (d.mods || []).find((m) => /^[kd]/.test(m.kind));
    const keptOf = (d) => { const k = keeps(d), c = d.count ? d.count.t === "num" ? d.count.value : NaN : 1; return !k ? c : /^k/.test(k.kind) ? Math.min(k.n, c) : c - k.n; };
    // Tried in Alchemy 1.51: without curly brackets, a sum is compared as a whole, bonus and kept dice included. Several kept dice
    // alone are compared one by one: adding 0 makes them a sum. But dice written right before the sign take the comparison for
    // themselves, and the rest of the sum is added to their successes: 5+1d1>=6 gives 5. There too, adding 0 is enough
    const lastOf = (n) => (n.t === "op" ? lastOf(n.right) : n.t === "minus" ? lastOf(n.inner) : n);
    function judge(node, c) {
      const left = node.left, group = left.t === "group" && left.items.length === 1 ? left.items[0] : null;
      if (group && diceIn(group).some(keeps)) {
        const inner = src(group) + ((group.t === "dice" ? keptOf(group) !== 1 : lastOf(group).t === "dice") ? "+0" : "");
        wrong(left.from, left.to, L("Entre accolades, Alchemy ignore « garder le plus haut ou le plus bas » et additionne tous les dés. Sans accolades, il compare bien le total.", "Inside curly brackets, Alchemy ignores “keep highest or lowest” and adds all the dice. Without them, it does compare the total.", "Entre llaves, Alchemy ignora «conservar el más alto o el más bajo» y suma todos los dados. Sin llaves, sí compara el total.", "Tussen accolades negeert Alchemy “hoogste of laagste houden” en telt het alle dobbelstenen op. Zonder accolades vergelijkt het wel het totaal.", "W nawiasach klamrowych Alchemy pomija „zachowaj najwyższą lub najniższą” i dodaje wszystkie kości. Bez nich porównuje sumę.", "Entre chaves, o Alchemy ignora “manter o maior ou o menor” e soma todos os dados. Sem as chaves, ele compara mesmo o total."), group.t === "compare" ? null : [left.from, left.to, inner]);
      } else if (left.t === "op" && lastOf(left).t === "dice") {
        const last = lastOf(left);
        wrong(last.from, c.to, L("Les dés écrits juste avant le signe sont comparés tout seuls, et le reste s’ajoute à leurs succès : le résultat est faux. Ajouter « +0 » avant le signe fait comparer le total.", "The dice written right before the sign are compared on their own, and the rest is added to their successes: the result is wrong. Adding “+0” before the sign makes it compare the total.", "Los dados escritos justo antes del signo se comparan solos, y el resto se suma a sus éxitos: el resultado es falso. Añadir «+0» antes del signo hace que compare el total.", "De dobbelstenen direct voor het teken worden apart vergeleken, en de rest wordt bij hun successen opgeteld: het resultaat klopt niet. Met “+0” voor het teken wordt het totaal vergeleken.", "Kości zapisane tuż przed znakiem są porównywane osobno, a reszta jest dodawana do ich sukcesów: wynik jest błędny. Dopisanie „+0” przed znakiem sprawia, że porównywana jest suma.", "Os dados escritos logo antes do sinal são comparados sozinhos, e o resto é somado aos sucessos deles: o resultado fica errado. Acrescentar “+0” antes do sinal faz comparar o total."), [left.to, left.to, "+0"]);
      } else if (group && dropsDice(group)) {
        wrong(left.from, left.to, L("Entre accolades, Alchemy additionne les dés au lieu de les soustraire. Sans accolades, avec « +0 » avant le signe, le compte est bon.", "Inside curly brackets, Alchemy adds the dice instead of subtracting them. Without them, with “+0” before the sign, the count is right.", "Entre llaves, Alchemy suma los dados en lugar de restarlos. Sin llaves, con «+0» antes del signo, la cuenta es correcta.", "Tussen accolades telt Alchemy de dobbelstenen op in plaats van ze af te trekken. Zonder accolades, met “+0” voor het teken, klopt de berekening.", "W nawiasach klamrowych Alchemy dodaje kości, zamiast je odejmować. Bez nich, z „+0” przed znakiem, rachunek się zgadza.", "Entre chaves, o Alchemy soma os dados em vez de subtraí-los. Sem as chaves, com “+0” antes do sinal, a conta fica certa."), [left.from, left.to, src(group) + (lastOf(group).t === "dice" ? "+0" : "")]);
      } else if (left.t === "num") wrong(c.from, c.to, L("Il n’y a aucun dé à comparer.", "There is no die to compare.", "No hay ningún dado que comparar.", "Er is geen dobbelsteen om te vergelijken.", "Nie ma żadnej kości do porównania.", "Não há nenhum dado para comparar."), null, "warn");
      // The target itself, tried in Alchemy 1.51 on January 1st, 2027: 1d1+5>=5+1 fails and 1d1+5>=(5+1) succeeds
      const right = node.right, plainPool = left.t === "dice" && left.mods.every((m) => m.kind === "!"), sumLeft = left.t === "op" || (left.t === "dice" && keptOf(left) === 1);
      if (hasDice(right)) {
        const opposed = sumLeft && !node.extra.length;
        wrong(c.from, right.to, L("Des dés dans le seuil : la carte du chat affiche un faux seuil, ou un simple 1 ou 0. Pour opposer deux jets, comparez leur différence à 0.", "Dice in the target: the chat card shows a wrong target, or just 1 or 0. To oppose two rolls, compare their difference with 0.", "Dados en el objetivo: la tarjeta del chat muestra un objetivo falso, o solo 1 o 0. Para oponer dos tiradas, compare su diferencia con 0.", "Dobbelstenen in het doel: de chatkaart toont een verkeerd doel, of alleen 1 of 0. Vergelijk bij twee worpen tegen elkaar hun verschil met 0.", "Kości w progu: karta na czacie pokazuje błędny próg albo tylko 1 lub 0. Aby przeciwstawić dwa rzuty, porównaj ich różnicę z 0.", "Dados no alvo: o cartão do chat mostra um alvo errado, ou só 1 ou 0. Para opor duas rolagens, compare a diferença delas com 0."), opposed ? [left.from, right.to, `${src(left)}-(${src(right)})+0${c.op}0`] : null, "warn");
      } else if (right.t === "minus" || (right.t === "num" && right.value < 0)) {
        const n = right.t === "minus" && right.inner.t === "num" ? right.inner.value : 0;
        wrong(c.from, right.to, L("Alchemy ne compare pas à un seuil négatif : il donne un simple total. Ajoutez la même valeur des deux côtés pour comparer à 0.", "Alchemy does not compare with a negative target: it gives a plain total. Add the same value on both sides to compare with 0.", "Alchemy no compara con un objetivo negativo: da un total sin más. Sume el mismo valor en los dos lados para comparar con 0.", "Alchemy vergelijkt niet met een negatief doel: het geeft een gewoon totaal. Tel aan beide kanten dezelfde waarde op om met 0 te vergelijken.", "Alchemy nie porównuje z ujemnym progiem: podaje zwykłą sumę. Dodaj tę samą wartość po obu stronach, aby porównać z 0.", "O Alchemy não compara com um alvo negativo: ele dá só um total. Some o mesmo valor dos dois lados para comparar com 0."), n && sumLeft ? [left.to, right.to, `+${n}${c.op}0`] : null);
      } else if (right.t === "call") {
        wrong(right.from, right.to, L("Avec un calcul comme celui-ci pour seuil, la carte du chat affiche 1 ou 0 au lieu de « réussi » ou « raté ».", "With a calculation like this as the target, the chat card shows 1 or 0 instead of success or failure.", "Con un cálculo así como objetivo, la tarjeta del chat muestra 1 o 0 en lugar de éxito o fallo.", "Met zo’n berekening als doel toont de chatkaart 1 of 0 in plaats van succes of mislukking.", "Przy takim działaniu jako progu karta na czacie pokazuje 1 lub 0 zamiast sukcesu lub porażki.", "Com um cálculo assim como alvo, o cartão do chat mostra 1 ou 0 em vez de sucesso ou falha."), null, "warn");
      } else if (right.t === "op" && "+-".includes(right.op) && !plainPool && !(left.t === "group" && left.items.length === 1)) {
        wrong(right.from, right.to, L("Un seuil calculé doit être entre parenthèses : sinon Alchemy compare chaque dé au lieu du résultat, et le jet est faux.", "A target that is worked out must be in round brackets: otherwise Alchemy compares each die instead of the result, and the roll is wrong.", "Un objetivo calculado debe ir entre paréntesis: si no, Alchemy compara cada dado en lugar del resultado, y la tirada es falsa.", "Een berekend doel moet tussen ronde haakjes staan: anders vergelijkt Alchemy elke dobbelsteen in plaats van het resultaat, en klopt de worp niet.", "Obliczany próg musi być w nawiasie okrągłym: inaczej Alchemy porównuje każdą kość zamiast wyniku i rzut jest błędny.", "Um alvo calculado deve ficar entre parênteses: senão o Alchemy compara cada dado em vez do resultado, e a rolagem fica errada."), [right.from, right.to, `(${src(right)})`]);
      }
    }
    function chain(next, min) {
      let left = next();
      for (;;) {
        const s = sign(min);
        if (!s) return left;
        const at = i; i++;
        if (s === "*" && text[i] === "*") i++;
        skip();
        if (/[+*/×÷]/.test(text[i] || "")) { wrong(at, i + 1, L("Deux signes de calcul se suivent.", "Two calculation signs in a row.", "Dos signos de cálculo seguidos.", "Twee rekentekens achter elkaar.", "Dwa znaki działań obok siebie.", "Dois sinais de cálculo seguidos."), [at, i + 1, s]); i++; }
        if (i >= text.length || /[)}\],]/.test(text[i])) { wrong(at, at + 1, L(`Il manque quelque chose après ${q(s)}.`, `Something is missing after ${q(s)}.`, `Falta algo después de ${q(s)}.`, `Er ontbreekt iets na ${q(s)}.`, `Czegoś brakuje po ${q(s)}.`, `Falta alguma coisa depois de ${q(s)}.`), [at, at + 1, ""]); return left; }
        const right = next();
        piece(at, at + 1, "sign", { "+": L("on ajoute", "add", "se suma", "optellen", "dodaj", "soma"), "-": L("on retire", "take away", "se resta", "aftrekken", "odejmij", "subtrai"), "*": L("on multiplie par", "multiply by", "multiplica por", "vermenigvuldigen met", "pomnóż przez", "multiplica por"), "/": L("on divise par", "divide by", "divide entre", "delen door", "podziel przez", "divide por"), "%": L("reste de la division par", "remainder of the division by", "resto de la división entre", "rest van de deling door", "reszta z dzielenia przez", "resto da divisão por"), "^": L("puissance", "to the power of", "elevado a", "tot de macht", "do potęgi", "elevado a") }[s]);
        left = { t: "op", op: s, left, right, from: left.from, to: right.to };
      }
    }
    const sum = () => chain(() => chain(single, 2), 1);

    function single() {
      skip();
      const from = i;
      if (text[i] === "-" || text[i] === "−" || text[i] === "–") { if (text[i] !== "-") wrong(i, i + 1, L(`Alchemy ne connaît pas le signe ${q(text[i])}. Écrivez ${q("-")}.`, `Alchemy does not know the ${q(text[i])} sign. Write ${q("-")}.`, `Alchemy no conoce el signo ${q(text[i])}. Escriba ${q("-")}.`, `Alchemy kent het teken ${q(text[i])} niet. Schrijf ${q("-")}.`, `Alchemy nie zna znaku ${q(text[i])}. Wpisz ${q("-")}.`, `O Alchemy não conhece o sinal ${q(text[i])}. Escreva ${q("-")}.`), [i, i + 1, "-"]); i++; const inner = single(); return { t: "minus", inner, from, to: inner.to }; }
      let node = atom();
      for (;;) { // a number, a bracket or a reference can be a number of dice
        const rest = text.slice(i);
        const tag = node.t === "dice" && /^\[([^\]$~]*)\]/.exec(rest);
        if (tag && ![names.attributes, names.skills, names.trackers].some((list) => (list || []).some((x) => plain(x) === plain(tag[1])))) { wrong(node.from, i + tag[0].length, L(`Alchemy n’a pas d’étiquette de dés : ${q(tag[0])} compte 0 et se colle au nombre de faces (1d6 devient 1d60).`, `Alchemy has no dice labels: ${q(tag[0])} counts 0 and sticks to the number of sides (1d6 becomes 1d60).`, `Alchemy no tiene etiquetas de dados: ${q(tag[0])} cuenta 0 y se pega al número de caras (1d6 se convierte en 1d60).`, `Alchemy heeft geen labels voor dobbelstenen: ${q(tag[0])} telt 0 en plakt aan het aantal zijden (1d6 wordt 1d60).`, `Alchemy nie ma etykiet kości: ${q(tag[0])} liczy się jako 0 i przykleja się do liczby ścianek (1d6 staje się 1d60).`, `O Alchemy não tem etiquetas de dados: ${q(tag[0])} conta 0 e gruda no número de lados (1d6 vira 1d60).`), [i, i + tag[0].length, ""]); i += tag[0].length; continue; }
        if (node.t === "call" && /^[dD](?=[\d%F([{])/.test(rest)) wrong(node.from, node.to, L("Pour servir de nombre de dés, ce calcul doit être entre parenthèses.", "To be a number of dice, this calculation must be in round brackets.", "Para ser un número de dados, este cálculo debe ir entre paréntesis.", "Als aantal dobbelstenen moet deze berekening tussen ronde haakjes staan.", "Aby być liczbą kości, to działanie musi być w nawiasie okrągłym.", "Para ser um número de dados, este cálculo deve ficar entre parênteses."), [node.from, node.to, `(${src(node)})`]);
        if (/^[dD](?=[\d%F([{])/.test(rest)) node = dice(node);
        else if (/^c\(/i.test(rest)) node = custom(node);
        else if (/^[[(]/.test(rest) && node.t !== "broken" && node.t !== "group") {
          const at = i, one = node.t === "num" && node.value === 1 && rest[0] === "[";
          const next = atom();
          wrong(node.from, next.to, one ? L("Ce 1 se colle à la valeur : avec un dé à 8 faces, Alchemy lance 11d8. La référence seule suffit.", "This 1 sticks to the value: with a d8, Alchemy rolls 11d8. The reference alone is enough.", "Este 1 se pega al valor: con un d8, Alchemy lanza 11d8. Basta con la referencia sola.", "Deze 1 plakt aan de waarde: bij een d8 werpt Alchemy 11d8. De verwijzing alleen is genoeg.", "To 1 przykleja się do wartości: przy d8 Alchemy rzuca 11d8. Wystarczy samo odwołanie.", "Este 1 gruda no valor: com um d8, o Alchemy rola 11d8. A referência sozinha basta.") : L("Il manque un signe de calcul entre les deux : ils se collent l’un à l’autre.", "A calculation sign is missing between the two: they stick together.", "Falta un signo de cálculo entre los dos: se pegan.", "Er ontbreekt een rekenteken tussen de twee: ze plakken aan elkaar.", "Brakuje znaku działania między nimi: sklejają się.", "Falta um sinal de cálculo entre os dois: eles grudam."), one ? [node.from, node.to, ""] : [at, at, "*"]);
          node = { t: "op", op: "*", left: node, right: next, from: node.from, to: next.to };
        } else if (/^\d/.test(rest) && /^(ref|paren)$/.test(node.t)) {
          const at = i, next = atom();
          wrong(node.from, next.to, L("Il manque un signe de calcul entre les deux : ils se collent l’un à l’autre.", "A calculation sign is missing between the two: they stick together.", "Falta un signo de cálculo entre los dos: se pegan.", "Er ontbreekt een rekenteken tussen de twee: ze plakken aan elkaar.", "Brakuje znaku działania między nimi: sklejają się.", "Falta um sinal de cálculo entre os dois: eles grudam."), [at, at, "+"]);
          node = { t: "op", op: "+", left: node, right: next, from: node.from, to: next.to };
        } else return node;
      }
    }
    const FUNCTIONS = { abs: 1, sign: 1, floor: 1, ceil: 1, round: 1, max: 1, min: 1, sqrt: 1, pow: 1, log: 1 };
    function atom() {
      skip();
      const from = i, rest = text.slice(i), c = text[i];
      let m;
      if (i >= text.length) { wrong(Math.max(0, i - 1), i, L("La formule s’arrête trop tôt.", "The formula stops too early.", "La fórmula se detiene demasiado pronto.", "De formule stopt te vroeg.", "Formuła kończy się za wcześnie.", "A fórmula para cedo demais."), null); return { t: "broken", from, to: i }; }
      if ((m = /^\d+(?:([.,])\d+)?/.exec(rest)) && !(m[1] === "," && inGroup)) {
        if (m[1] === ",") wrong(from, from + m[0].length, L("Un nombre à virgule s’écrit avec un point.", "A decimal number is written with a dot.", "Un número decimal se escribe con punto.", "Een decimaal getal schrijf je met een punt.", "Liczbę dziesiętną zapisuje się z kropką.", "Um número decimal é escrito com ponto."), [from, from + m[0].length, m[0].replace(",", ".")]);
        i += m[0].length; return number(from, m[0].replace(",", "."));
      }
      if ((m = /^\d+/.exec(rest))) { i += m[0].length; return number(from, m[0]); }
      if (/^[dD](?=[\d%F([{])/.test(rest)) return { t: "none", from, to: from };
      if (/^c\(/i.test(rest)) return { t: "none", from, to: from };
      if (c === "[") {
        const end = text.indexOf("]", i);
        if (end < 0) {
          const call = /^\[\s*\$?\w+(\([^)]*\))?/.exec(rest), stop = i + (call ? call[0].length : rest.length);
          wrong(from, stop, L("Il manque le crochet fermant « ] ».", "The closing “]” is missing.", "Falta el corchete «]» de cierre.", "De sluitende “]” ontbreekt.", "Brakuje zamykającego „]”.", "Falta o colchete “]” de fechamento."), [stop, stop, "]"]);
          i = stop; return reference(from, stop, from + 1, text.slice(from + 1, stop));
        }
        i = end + 1; return reference(from, i, from + 1, text.slice(from + 1, end));
      }
      if ((m = /^\$\w+(\([^)]*\))?/.exec(rest))) {
        i += m[0].length;
        if (text[i] === "]") { i++; wrong(from, i, L("Il manque le crochet ouvrant « [ ».", "The opening “[” is missing.", "Falta el corchete «[» de apertura.", "De openende “[” ontbreekt.", "Brakuje otwierającego „[”.", "Falta o colchete “[” de abertura."), [from, from, "["]); return reference(from, i, from, m[0]); }
        wrong(from, i, L("Une référence s’écrit entre crochets.", "A reference goes in square brackets.", "Una referencia va entre corchetes.", "Een verwijzing staat tussen vierkante haken.", "Odwołanie zapisuje się w nawiasach kwadratowych.", "Uma referência fica entre colchetes."), [from, i, `[${m[0]}]`]);
        return reference(from, i, from, m[0]);
      }
      if (c === "(") {
        i++; const inner = whole(); skip();
        if (text[i] === ")") i++; else wrong(from, from + 1, L("Cette parenthèse n’est jamais fermée.", "This bracket is never closed.", "Este paréntesis no se cierra nunca.", "Dit haakje wordt nergens gesloten.", "Ten nawias nigdy się nie zamyka.", "Este parêntese nunca é fechado."), [i, i, ")"]);
        const node = { t: "paren", inner, from, to: i };
        const pool = /^(k[hl]?|d[hl])\d+/.exec(text.slice(i));
        if (pool) { piece(i, i + pool[0].length, "mod", modSay(modOf(pool[0]))); i += pool[0].length; node.to = i; }
        return node;
      }
      if (c === "{") {
        i++; const items = []; const before = inGroup; inGroup = true;
        do { items.push(whole()); skip(); } while (text[i] === "," && ++i);
        inGroup = before;
        if (text[i] === "}") i++; else wrong(from, from + 1, L("Cette accolade n’est jamais fermée.", "This curly bracket is never closed.", "Esta llave no se cierra nunca.", "Deze accolade wordt nergens gesloten.", "Ten nawias klamrowy nigdy się nie zamyka.", "Esta chave nunca é fechada."), [i, i, "}"]);
        const mod = /^(k[hl]?|d[hl])\d+/.exec(text.slice(i));
        piece(from, from + 1, "group", items.length > 1 ? L("chaque dé du groupe est comparé à part", "each die of the group is compared separately", "cada dado del grupo se compara por separado", "elke dobbelsteen van de groep wordt apart vergeleken", "każda kość grupy jest porównywana osobno", "cada dado do grupo é comparado separadamente") : L("tout le groupe est additionné avant la comparaison", "the whole group is added up before the comparison", "todo el grupo se suma antes de la comparación", "de hele groep wordt opgeteld voor de vergelijking", "cała grupa jest sumowana przed porównaniem", "o grupo inteiro é somado antes da comparação"));
        if (mod) { piece(i, i + mod[0].length, "mod", modSay(modOf(mod[0]))); i += mod[0].length; }
        return { t: "group", items, mod: mod ? modOf(mod[0]) : null, from, to: i };
      }
      if ((m = /^([\p{L}_]+)\(/u.exec(rest))) {
        const word = m[1], low = word.toLowerCase();
        if (/^(attribute|skill|tracker|prompt|sheetdata|current)$/.test(low)) { const end = text.indexOf(")", i), stop = end < 0 ? text.length : end + 1; i = stop; wrong(from, i, L("Une référence s’écrit entre crochets, avec le signe « $ ».", "A reference goes in square brackets, with the “$” sign.", "Una referencia va entre corchetes, con el signo «$».", "Een verwijzing staat tussen vierkante haken, met het teken “$”.", "Odwołanie zapisuje się w nawiasach kwadratowych, ze znakiem „$”.", "Uma referência fica entre colchetes, com o sinal “$”."), [from, i, `[$${text.slice(from, i)}]`]); return { t: "broken", from, to: i }; }
        i += m[0].length; const args = [], before = inGroup; inGroup = true;
        do { args.push(sum()); skip(); } while (text[i] === "," && ++i);
        inGroup = before;
        if (text[i] === ")") i++; else wrong(from, from + m[0].length, L("Cette parenthèse n’est jamais fermée.", "This bracket is never closed.", "Este paréntesis no se cierra nunca.", "Dit haakje wordt nergens gesloten.", "Ten nawias nigdy się nie zamyka.", "Este parêntese nunca é fechado."), [i, i, ")"]);
        const node = { t: "call", name: low, items: args, from, to: i };
        if (!(low in FUNCTIONS)) { const near = nearest(low, Object.keys(FUNCTIONS)); wrong(from, from + word.length, L(`Alchemy ne connaît pas le calcul ${q(word)}.`, `Alchemy does not know the ${q(word)} calculation.`, `Alchemy no conoce el cálculo ${q(word)}.`, `Alchemy kent de berekening ${q(word)} niet.`, `Alchemy nie zna działania ${q(word)}.`, `O Alchemy não conhece o cálculo ${q(word)}.`), near ? [from, from + word.length, near] : null); }
        else if (word !== low) wrong(from, from + word.length, L("Les calculs s’écrivent en minuscules.", "Calculations are written in lower case.", "Los cálculos se escriben en minúsculas.", "Berekeningen schrijf je in kleine letters.", "Działania zapisuje się małymi literami.", "Os cálculos são escritos em minúsculas."), [from, from + word.length, low]);
        piece(from, from + word.length, "call", callSay(low));
        return node;
      }
      if ((m = /^[\p{L}_][\p{L}\d_ -]*[\p{L}\d_]|^[\p{L}_]/u.exec(rest))) {
        const all = [["attribute", names.attributes], ["skill", names.skills], ["tracker", names.trackers]];
        let word = m[0], call = "", good = "";
        for (let w = m[0]; w && !call; w = w.replace(/[ -]*[\p{L}\d_]+$/u, "")) for (const [kind, list] of all) { const x = (list || []).find((n) => plain(n) === plain(w)); if (x && !call) { call = kind; good = x; word = w; } }
        if (!call) word = word.split(" ")[0];
        i += word.length;
        const sample = /^(attribute|skill)$/i.test(word);
        wrong(from, i, sample ? L("C’est l’exemple grisé d’Alchemy, pas une vraie formule : mettez le nom de votre caractéristique ou de votre compétence, comme [$attribute(force)].", "This is Alchemy’s greyed example, not a real formula: put the name of your attribute or skill, like [$attribute(strength)].", "Este es el ejemplo en gris de Alchemy, no una fórmula real: ponga el nombre de su atributo o habilidad, como [$attribute(fuerza)].", "Dit is het grijze voorbeeld van Alchemy, geen echte formule: zet er de naam van je attribuut of vaardigheid in, zoals [$attribute(kracht)].", "To szary przykład z Alchemy, a nie prawdziwa formuła: wpisz nazwę swojego atrybutu lub umiejętności, na przykład [$attribute(siła)].", "Este é o exemplo em cinza do Alchemy, não uma fórmula de verdade: coloque o nome do seu atributo ou da sua habilidade, como [$attribute(força)].") : L(`Alchemy ne lit pas ${q(word)} tout seul, et peut l’ignorer sans prévenir. Une caractéristique s’écrit [$attribute(${word})], une compétence [$skill(${word})].`, `Alchemy does not read ${q(word)} on its own, and may ignore it without a word. An attribute is written [$attribute(${word})], a skill [$skill(${word})].`, `Alchemy no lee ${q(word)} por sí solo, y puede ignorarlo sin avisar. Un atributo se escribe [$attribute(${word})], una habilidad [$skill(${word})].`, `Alchemy leest ${q(word)} niet op zichzelf, en kan het zonder waarschuwing negeren. Een attribuut schrijf je als [$attribute(${word})], een vaardigheid als [$skill(${word})].`, `Alchemy nie odczytuje samego ${q(word)} i może to pominąć bez ostrzeżenia. Atrybut zapisuje się [$attribute(${word})], a umiejętność [$skill(${word})].`, `O Alchemy não lê ${q(word)} sozinho, e pode ignorá-lo sem avisar. Um atributo se escreve [$attribute(${word})], uma habilidade [$skill(${word})].`), call ? [from, i, `[$${call}(${good})]`] : null);
        return { t: "broken", from, to: i };
      }
      if (/[)\]},]/.test(c)) { wrong(i, i + 1, L("Il manque une valeur juste avant ce signe.", "A value is missing right before this sign.", "Falta un valor justo antes de este signo.", "Er ontbreekt een waarde direct voor dit teken.", "Brakuje wartości tuż przed tym znakiem.", "Falta um valor logo antes deste sinal."), null); return { t: "broken", from, to: i }; }
      i++;
      if (SIGN[c]) { wrong(from, i, L("Cette ligne commence par un signe de calcul.", "This line starts with a calculation sign.", "Esta línea empieza con un signo de cálculo.", "Deze regel begint met een rekenteken.", "Ta linia zaczyna się od znaku działania.", "Esta linha começa com um sinal de cálculo."), [from, i, ""]); return single(); }
      wrong(from, i, L(`Alchemy ne connaît pas le signe ${q(c)}.`, `Alchemy does not know the ${q(c)} sign.`, `Alchemy no conoce el signo ${q(c)}.`, `Alchemy kent het teken ${q(c)} niet.`, `Alchemy nie zna znaku ${q(c)}.`, `O Alchemy não conhece o sinal ${q(c)}.`), null);
      return { t: "broken", from, to: i };
    }
    let inGroup = false;
    const number = (from, s) => ({ t: "num", value: Number(s), from, to: i });

    // ----- Dice -----
    const modOf = (s) => { const m = /^(k[hl]?|d[hl]?)(\d+)?$/.exec(s); return { kind: m[1] === "k" ? "kh" : m[1] === "d" ? "dl" : m[1], n: m[2] === undefined ? 1 : Number(m[2]) }; };
    function modSay(m) {
      const n = m.n, many = n > 1;
      switch (m.kind) {
        case "kh": return many ? L(`on garde les ${n} plus hauts`, `keep the ${n} highest`, `se conservan los ${n} más altos`, `houd de ${n} hoogste`, `zachowaj najwyższe: ${n}`, `mantém os ${n} maiores`) : L("on garde le plus haut", "keep the highest", "se conserva el más alto", "houd de hoogste", "zachowaj najwyższą", "mantém o maior");
        case "kl": return many ? L(`on garde les ${n} plus bas`, `keep the ${n} lowest`, `se conservan los ${n} más bajos`, `houd de ${n} laagste`, `zachowaj najniższe: ${n}`, `mantém os ${n} menores`) : L("on garde le plus bas", "keep the lowest", "se conserva el más bajo", "houd de laagste", "zachowaj najniższą", "mantém o menor");
        case "dh": return many ? L(`on retire les ${n} plus hauts`, `drop the ${n} highest`, `se quitan los ${n} más altos`, `laat de ${n} hoogste weg`, `odrzuć najwyższe: ${n}`, `retira os ${n} maiores`) : L("on retire le plus haut", "drop the highest", "se quita el más alto", "laat de hoogste weg", "odrzuć najwyższą", "retira o maior");
        case "dl": return many ? L(`on retire les ${n} plus bas`, `drop the ${n} lowest`, `se quitan los ${n} más bajos`, `laat de ${n} laagste weg`, `odrzuć najniższe: ${n}`, `retira os ${n} menores`) : L("on retire le plus bas", "drop the lowest", "se quita el más bajo", "laat de laagste weg", "odrzuć najniższą", "retira o menor");
        case "+": case "?": return m.say;
        case "!": return (m.how ? { "!!": L("explosion cumulée sur le même dé : ", "explosions piled on the same die: ", "explosiones acumuladas en el mismo dado: ", "explosies opgestapeld op dezelfde dobbelsteen: ", "eksplozje sumowane na tej samej kości: ", "explosões acumuladas no mesmo dado: "), p: L("explosion affaiblie, chaque relance perd 1 : ", "weakening explosion, each new roll loses 1: ", "explosión debilitada, cada nueva tirada pierde 1: ", "afzwakkende explosie, elke nieuwe worp verliest 1: ", "słabnąca eksplozja, każdy kolejny rzut traci 1: ", "explosão enfraquecida, cada nova rolagem perde 1: ") }[m.how] : "") + (m.on ? L(`on relance et on ajoute chaque dé ${against(m.on[0], m.on[1])}`, `roll again and add each die that is ${against(m.on[0], m.on[1])}`, `se vuelve a lanzar y se suma cada dado ${against(m.on[0], m.on[1])}`, `werp opnieuw en tel op, elke dobbelsteen met ${against(m.on[0], m.on[1])}`, `rzuć ponownie i dodaj każdą kość z wynikiem ${against(m.on[0], m.on[1])}`, `rola de novo e soma cada dado ${against(m.on[0], m.on[1])}`) : m.how ? L("au maximum, on relance et on ajoute", "at the maximum, roll again and add", "en el máximo, se vuelve a lanzar y se suma", "op het maximum: werp opnieuw en tel op", "przy maksimum rzuć ponownie i dodaj", "no máximo, rola de novo e soma") : L("dé explosif : au maximum, on relance et on ajoute", "exploding: at the maximum, roll again and add", "dado explosivo: en el máximo, se vuelve a lanzar y se suma", "explosief: op het maximum opnieuw werpen en optellen", "kość eksplodująca: przy maksimum rzuć ponownie i dodaj", "dado explosivo: no máximo, rola de novo e soma"));
        case "r": return (m.on ? L(`on relance tout dé ${against(m.on[0], m.on[1])}`, `reroll any die that is ${against(m.on[0], m.on[1])}`, `se relanza todo dado ${against(m.on[0], m.on[1])}`, `werp elke dobbelsteen met ${against(m.on[0], m.on[1])} opnieuw`, `przerzuć każdą kość z wynikiem ${against(m.on[0], m.on[1])}`, `rola de novo todo dado ${against(m.on[0], m.on[1])}`) : L("on relance les 1", "reroll the 1s", "se relanzan los 1", "werp de 1’en opnieuw", "przerzuć jedynki", "rola de novo os 1")) + (m.once ? L(", une seule fois", ", once only", ", una sola vez", ", maar één keer", ", tylko raz", ", uma única vez") : "");
        default: return L("réglage rare, jamais essayé", "rare setting, never tried", "ajuste poco común, nunca probado", "zeldzame instelling, nooit geprobeerd", "rzadkie ustawienie, nigdy niesprawdzone", "ajuste raro, nunca testado");
      }
    }
    function otherMod(s) {
      const n = /\d+/.exec(s), on = /^c[sf](>=|<=|>|<|=)?(\d+)/.exec(s);
      if (/^min/.test(s)) return { kind: "+", say: L(`un dé sous ${n} compte ${n}`, `a die below ${n} counts as ${n}`, `un dado por debajo de ${n} cuenta como ${n}`, `een dobbelsteen onder ${n} telt als ${n}`, `kość poniżej ${n} liczy się jako ${n}`, `um dado abaixo de ${n} conta como ${n}`) };
      if (/^max/.test(s)) return { kind: "+", say: L(`un dé au-dessus de ${n} compte ${n}`, `a die above ${n} counts as ${n}`, `un dado por encima de ${n} cuenta como ${n}`, `een dobbelsteen boven ${n} telt als ${n}`, `kość powyżej ${n} liczy się jako ${n}`, `um dado acima de ${n} conta como ${n}`) };
      if (/^u/.test(s)) return { kind: "+", say: L("on relance les dés qui font la même valeur", "roll again the dice showing the same value", "se vuelven a lanzar los dados con el mismo valor", "werp de dobbelstenen met dezelfde waarde opnieuw", "przerzuć kości z taką samą wartością", "rola de novo os dados com o mesmo valor") + (s === "uo" ? L(", une seule fois", ", once only", ", una sola vez", ", maar één keer", ", tylko raz", ", uma única vez") : "") };
      if (on) return { kind: "?", say: (s[1] === "s" ? L("marque comme critique chaque dé ", "marks as critical each die that is ", "marca como crítico cada dado ", "markeert als kritiek elke dobbelsteen met ", "oznacza jako krytyczną każdą kość z wynikiem ", "marca como crítico cada dado ") : L("marque comme échec critique chaque dé ", "marks as a fumble each die that is ", "marca como pifia cada dado ", "markeert als kritieke mislukking elke dobbelsteen met ", "oznacza jako krytyczną porażkę każdą kość z wynikiem ", "marca como falha crítica cada dado ")) + against(on[1] || "=", on[2]) + L(", sans changer le résultat", ", without changing the result", ", sin cambiar el resultado", ", zonder het resultaat te veranderen", ", bez zmiany wyniku", ", sem mudar o resultado") };
      return { kind: "?", say: s === "sd" ? L("dés rangés du plus haut au plus bas", "dice sorted from highest to lowest", "dados ordenados de mayor a menor", "dobbelstenen gesorteerd van hoog naar laag", "kości uporządkowane od najwyższej do najniższej", "dados ordenados do maior para o menor") : L("dés rangés du plus bas au plus haut", "dice sorted from lowest to highest", "dados ordenados de menor a mayor", "dobbelstenen gesorteerd van laag naar hoog", "kości uporządkowane od najniższej do najwyższej", "dados ordenados do menor para o maior") };
    }
    function dice(count) {
      const from = count.from, at = i;
      if (text[i] === "D") wrong(i, i + 1, L("Le « d » des dés s’écrit en minuscule.", "The “d” of the dice is written in lower case.", "La «d» de los dados se escribe en minúscula.", "De “d” van de dobbelstenen schrijf je als kleine letter.", "„d” w zapisie kości pisze się małą literą.", "O “d” dos dados é escrito em minúscula."), [i, i + 1, "d"]);
      i++;
      let sides, m;
      const rest = text.slice(i);
      if ((m = /^(\d+|%|F(?:\.[12])?)/.exec(rest))) { i += m[0].length; sides = m[0] === "%" ? { t: "num", value: 100 } : m[0][0] === "F" ? { t: "fate" } : { t: "num", value: Number(m[0]) }; Object.assign(sides, { from: i - m[0].length, to: i }); }
      else sides = atom();
      const node = { t: "dice", count: count.t === "none" ? null : count, sides, mods: [], from, to: i };
      if (sides.t === "num" && sides.value < 1) wrong(from, i, L("Un dé doit avoir au moins une face.", "A die needs at least one side.", "Un dado necesita al menos una cara.", "Een dobbelsteen heeft minstens één zijde nodig.", "Kość musi mieć co najmniej jedną ściankę.", "Um dado precisa de pelo menos um lado."), null);
      if (count.t === "num" && count.value < 1) wrong(from, i, L("Avec 0 dé, le jet vaut toujours 0.", "With 0 dice, the roll is always 0.", "Con 0 dados, la tirada siempre da 0.", "Met 0 dobbelstenen is de worp altijd 0.", "Przy 0 kości rzut zawsze daje 0.", "Com 0 dados, a rolagem dá sempre 0."), [count.from, count.to, "1"]);
      if (count.t === "num" && !Number.isInteger(count.value)) wrong(from, i, L("Le nombre de dés doit être un entier.", "The number of dice must be whole.", "El número de dados debe ser entero.", "Het aantal dobbelstenen moet een heel getal zijn.", "Liczba kości musi być całkowita.", "O número de dados deve ser inteiro."), null);
      piece(from, i, "dice", np({ ...node, mods: [] }));
      for (;;) {
        const s = text.slice(i), start = i;
        if ((m = /^rd([hf])/.exec(s))) { i += 3; node.mods.push({ kind: "+", say: m[1] === "h" ? L("dé d’Espoir de Daggerheart", "Daggerheart’s Hope die", "dado de Esperanza de Daggerheart", "Hoop-dobbelsteen van Daggerheart", "kość Nadziei z Daggerheart", "dado de Esperança do Daggerheart") : L("dé de Peur de Daggerheart", "Daggerheart’s Fear die", "dado de Miedo de Daggerheart", "Angst-dobbelsteen van Daggerheart", "kość Strachu z Daggerheart", "dado de Medo do Daggerheart") }); }
        else if ((m = /^(k[hl]?|d[hl]?)(\d+)?(?:(?<=\d)|(?![\p{L}(]))/iu.exec(s))) {
          i += m[0].length; const mod = modOf(m[0].toLowerCase()); node.mods.push(mod);
          if (m[0] !== m[0].toLowerCase()) wrong(start, i, L("Les réglages des dés s’écrivent en minuscules.", "Dice settings are written in lower case.", "Los ajustes de dados se escriben en minúsculas.", "Instellingen van dobbelstenen schrijf je in kleine letters.", "Ustawienia kości zapisuje się małymi literami.", "Os ajustes de dados são escritos em minúsculas."), [start, i, m[0].toLowerCase()]);
          else if (m[2] === undefined) wrong(start, i, L(`Précisez combien de dés : ${m[0]}1.`, `Say how many dice: ${m[0]}1.`, `Indique cuántos dados: ${m[0]}1.`, `Geef aan hoeveel dobbelstenen: ${m[0]}1.`, `Podaj, ile kości: ${m[0]}1.`, `Diga quantos dados: ${m[0]}1.`), [i, i, "1"]);
          if (count.t === "num" && mod.n >= count.value && count.value > 0) wrong(from, i, /^k/.test(mod.kind) ? L("Tous les dés sont gardés : ce réglage ne sert à rien. Pour choisir, il faut lancer plus de dés.", "All the dice are kept: this setting does nothing. To choose, roll more dice.", "Se conservan todos los dados: este ajuste no hace nada. Para elegir, lance más dados.", "Alle dobbelstenen worden gehouden: deze instelling doet niets. Werp meer dobbelstenen om te kunnen kiezen.", "Wszystkie kości zostają: to ustawienie nic nie robi. Aby wybierać, rzuć większą liczbą kości.", "Todos os dados são mantidos: este ajuste não faz nada. Para escolher, role mais dados.") : L("Tous les dés sont retirés.", "All the dice are dropped.", "Se quitan todos los dados.", "Alle dobbelstenen vallen weg.", "Wszystkie kości są odrzucane.", "Todos os dados são retirados."), null, "warn");
          if (mod.n === 0) wrong(start, i, L("Garder ou retirer 0 dé n’a pas de sens.", "Keeping or dropping 0 dice makes no sense.", "Conservar o quitar 0 dados no tiene sentido.", "0 dobbelstenen houden of weglaten heeft geen zin.", "Zachowanie lub odrzucenie 0 kości nie ma sensu.", "Manter ou retirar 0 dados não faz sentido."), null);
        } else if ((m = /^(!!p|!!|!p|!)(?:(>=|<=|>|<|=)?(\d+))?/.exec(s))) {
          i += m[0].length; node.mods.push({ kind: "!", how: /p/.test(m[1]) ? "p" : m[1] === "!!" ? "!!" : "", on: m[3] ? [m[2] || "=", m[3]] : null });
          if (sides.t === "num" && sides.value === 1) wrong(from, i, L("Un dé à une face explose sans fin.", "A one-sided die explodes forever.", "Un dado de una cara explota sin fin.", "Een dobbelsteen met één zijde explodeert eindeloos.", "Kość z jedną ścianką eksploduje bez końca.", "Um dado de um lado explode sem parar."), null);
          if (m[2] && m[2] !== "=" && !/^(>=|<=|[<>=])/.test(text.slice(i))) wrong(start, i, L("Collé au « ! », ce seuil dit quels dés sont relancés. Il ne compte pas les succès : pour cela, il faut d’abord dire quand le dé explose.", "Right after the “!”, this target says which dice are rolled again. It does not count successes: for that, first say when the die explodes.", "Justo después del «!», este objetivo dice qué dados se vuelven a lanzar. No cuenta éxitos: para eso, indique primero cuándo explota el dado.", "Direct na de “!” zegt dit doel welke dobbelstenen opnieuw worden geworpen. Het telt geen successen: geef daarvoor eerst aan wanneer de dobbelsteen explodeert.", "Tuż po „!” ten próg mówi, którymi kośćmi rzuca się ponownie. Nie liczy sukcesów: w tym celu najpierw podaj, kiedy kość eksploduje.", "Logo depois do “!”, este alvo diz quais dados são rolados de novo. Ele não conta sucessos: para isso, diga primeiro quando o dado explode."), sides.t === "num" ? [start, i, `${m[1]}=${sides.value}${m[2]}${m[3]}`] : null, "warn");
        } else if ((m = /^(ro?)(?:(>=|<=|>|<|=)?(\d+))?(?:(?<=\d)|(?![\p{L}(]))/iu.exec(s))) { i += m[0].length; node.mods.push({ kind: "r", once: /o/i.test(m[1]), on: m[3] ? [m[2] || "=", m[3]] : null }); }
        else if ((m = /^(uo?|sa|sd|s|min\d+|max\d+|c[sf](?:>=|<=|>|<|=)?\d+)(?:(?<=\d)|(?![\p{L}(]))/u.exec(s))) { i += m[0].length; node.mods.push(otherMod(m[0])); }
        else if ((m = /^(?!c\()[\p{L}]+\d*/u.exec(s))) {
          i += m[0].length;
          const low = m[0].toLowerCase(), better = /^(adv|avantage|h1?)$/.test(low) ? "kh1" : /^(dis|desavantage|désavantage|l1?|b1?)$/.test(low) ? "kl1" : /^hk?\d+$|^g\d+$/.test(low) ? "kh" + /\d+/.exec(low)[0] : /^lk?\d+$/.test(low) ? "kl" + /\d+/.exec(low)[0] : "";
          wrong(start, i, L(`Alchemy ne connaît pas le réglage ${q(m[0])}. Garder le plus haut s’écrit kh1, le plus bas kl1.`, `Alchemy does not know the ${q(m[0])} setting. Keep the highest is kh1, the lowest kl1.`, `Alchemy no conoce el ajuste ${q(m[0])}. Conservar el más alto es kh1, el más bajo kl1.`, `Alchemy kent de instelling ${q(m[0])} niet. De hoogste houden is kh1, de laagste kl1.`, `Alchemy nie zna ustawienia ${q(m[0])}. Zachowanie najwyższej to kh1, a najniższej kl1.`, `O Alchemy não conhece o ajuste ${q(m[0])}. Manter o maior é kh1, o menor kl1.`), better ? [start, i, better] : null);
          continue;
        } else break;
        piece(start, i, "mod", modSay(node.mods[node.mods.length - 1]));
      }
      if (node.mods.filter((m) => /^[kd]/.test(m.kind)).length > 1) wrong(from, i, L("Deux réglages « garder » ou « retirer » sur les mêmes dés se gênent : n’en laissez qu’un.", "Two “keep” or “drop” settings on the same dice get in each other’s way: leave only one.", "Dos ajustes «conservar» o «quitar» en los mismos dados se estorban: deje solo uno.", "Twee instellingen “houden” of “weglaten” op dezelfde dobbelstenen zitten elkaar in de weg: laat er maar één staan.", "Dwa ustawienia „zachowaj” lub „odrzuć” na tych samych kościach przeszkadzają sobie: zostaw tylko jedno.", "Dois ajustes “manter” ou “retirar” nos mesmos dados se atrapalham: deixe só um."), null);
      node.to = i;
      return node;
    }
    function custom(count) {
      const from = count.from, end = text.indexOf(")", i);
      let inner = text.slice(i + 2, end < 0 ? text.length : end).trim();
      const link = /^\$(attribute|skill)\(\s*([^),]+?)\s*$/i.exec(inner);
      i = end < 0 ? text.length : end + 1;
      if (end < 0) wrong(from, i, L("Cette parenthèse n’est jamais fermée.", "This bracket is never closed.", "Este paréntesis no se cierra nunca.", "Dit haakje wordt nergens gesloten.", "Ten nawias nigdy się nie zamyka.", "Este parêntese nunca é fechado."), [i, i, ")"]);
      if (link && text[i] === ")") i++;
      if (!inner) wrong(from, i, L("Il manque le nom du dé personnalisé.", "The name of the custom die is missing.", "Falta el nombre del dado personalizado.", "De naam van de aangepaste dobbelsteen ontbreekt.", "Brakuje nazwy własnej kości.", "Falta o nome do dado personalizado."), null);
      const node = { t: "custom", count: count.t === "none" ? null : count, name: link ? link[2] : inner, link: link ? link[1].toLowerCase() : "", from, to: i };
      if (!link && inner && names.dice && !names.dice.some((x) => x.toLowerCase() === inner.toLowerCase())) { const near = nearest(inner, names.dice), at = text.indexOf("(", from) + 1; wrong(from, i, L(`Aucun dé personnalisé ne s’appelle ${q(inner)} dans cet univers.`, `No custom die is called ${q(inner)} in this universe.`, `Ningún dado personalizado se llama ${q(inner)} en este universo.`, `Geen aangepaste dobbelsteen heet ${q(inner)} in dit universum.`, `Żadna własna kość nie nazywa się ${q(inner)} w tym uniwersum.`, `Nenhum dado personalizado se chama ${q(inner)} neste universo.`), near ? [at, at + inner.length, near] : null); }
      piece(from, i, "dice", np(node));
      const keep = /^(k[hl]|d[hl])(\d+)/.exec(text.slice(i));
      if (keep) { const at = i; i += keep[0].length; node.mods = [modOf(keep[0])]; node.to = i; piece(at, i, "mod", modSay(node.mods[0])); }
      return node;
    }
    const callSay = (name) => ({ abs: L("valeur sans son signe", "value without its sign", "valor sin su signo", "waarde zonder het teken", "wartość bez znaku", "valor sem o sinal"), sign: L("donne 1, 0 ou -1 selon le signe", "gives 1, 0 or -1 depending on the sign", "da 1, 0 o -1 según el signo", "geeft 1, 0 of -1 naargelang het teken", "daje 1, 0 lub -1 zależnie od znaku", "dá 1, 0 ou -1 conforme o sinal"), floor: L("arrondi à l’entier du dessous", "rounded down", "redondeado hacia abajo", "naar beneden afgerond", "zaokrąglenie w dół", "arredondado para baixo"), ceil: L("arrondi à l’entier du dessus", "rounded up", "redondeado hacia arriba", "naar boven afgerond", "zaokrąglenie w górę", "arredondado para cima"), round: L("arrondi au plus proche", "rounded to the nearest", "redondeado al más cercano", "afgerond op het dichtstbijzijnde getal", "zaokrąglenie do najbliższej", "arredondado para o mais próximo"), sqrt: L("racine carrée", "square root", "raíz cuadrada", "vierkantswortel", "pierwiastek kwadratowy", "raiz quadrada"), log: L("logarithme", "logarithm", "logaritmo", "logaritme", "logarytm", "logaritmo"), pow: L("puissance", "power", "potencia", "macht", "potęga", "potência"), max: L("la plus grande des valeurs", "the largest value", "el valor más grande", "de grootste waarde", "największa z wartości", "o maior valor"), min: L("la plus petite des valeurs", "the smallest value", "el valor más pequeño", "de kleinste waarde", "najmniejsza z wartości", "o menor valor") })[name] || name;

    // ----- In words -----
    // one: a single die; n: how many, when it is a number; how: how many, worked out; x: its sides, 0 when they are worked out
    function diceSay(one, n, how, x, faces) {
      switch (lang) {
        case "fr": return one ? `un dé ${faces}` : n ? `${n} dés ${faces}` : `des dés ${faces} (nombre de dés : ${how})`;
        case "es": return one ? `un dado ${faces}` : n ? `${n} dados ${faces}` : `dados ${faces} (número de dados: ${how})`;
        case "pt": return one ? `um dado ${faces}` : n ? `${n} dados ${faces}` : `dados ${faces} (número de dados: ${how})`;
        case "nl": return x ? (one ? `een d${x}` : n ? `${n} d${x}` : `d${x}’s (aantal dobbelstenen: ${how})`) : one ? `een dobbelsteen ${faces}` : n ? `${n} dobbelstenen ${faces}` : `dobbelstenen ${faces} (aantal dobbelstenen: ${how})`;
        case "pl": return x ? (one ? `kość d${x}` : n ? `${n} × d${x}` : `kości d${x} (liczba kości: ${how})`) : one ? `kość ${faces}` : n ? `${n} × kość ${faces}` : `kości ${faces} (liczba kości: ${how})`;
        default: return x ? (one ? `a d${x}` : n ? `${n} d${x}` : `d${x}s (number of dice: ${how})`) : one ? `a die ${faces}` : n ? `${n} dice ${faces}` : `dice ${faces} (number of dice: ${how})`;
      }
    }
    function np(n) {
      switch (n.t) {
        case "num": return lang === "en" ? String(n.value) : String(n.value).replace(".", ",");
        case "minus": return L("moins ", "minus ", "menos ", "min ", "minus ", "menos ") + np(n.inner);
        case "paren": return n.inner.t === "op" ? `(${np(n.inner)})` : np(n.inner);
        case "op": return `${np(n.left)}${{ "+": L(", plus ", ", plus ", ", más ", ", plus ", ", plus ", ", mais "), "-": L(", moins ", ", minus ", ", menos ", ", min ", ", minus ", ", menos "), "*": L(" multiplié par ", " times ", " multiplicado por ", " maal ", " razy ", " multiplicado por "), "/": L(" divisé par ", " divided by ", " dividido entre ", " gedeeld door ", " podzielone przez ", " dividido por "), "%": L(" modulo ", " modulo ", " módulo ", " modulo ", " modulo ", " módulo "), "^": L(" puissance ", " to the power of ", " elevado a ", " tot de macht ", " do potęgi ", " elevado a ") }[n.op]}${np(n.right)}`;
        case "call": return { floor: L("l’arrondi inférieur de ", "the rounded-down value of ", "el redondeo hacia abajo de ", "de naar beneden afgeronde waarde van ", "zaokrąglenie w dół z ", "o arredondamento para baixo de "), ceil: L("l’arrondi supérieur de ", "the rounded-up value of ", "el redondeo hacia arriba de ", "de naar boven afgeronde waarde van ", "zaokrąglenie w górę z ", "o arredondamento para cima de "), abs: L("la valeur sans signe de ", "the unsigned value of ", "el valor sin signo de ", "de waarde zonder teken van ", "wartość bez znaku z ", "o valor sem sinal de "), sign: L("le signe (1, 0 ou -1) de ", "the sign (1, 0 or -1) of ", "el signo (1, 0 o -1) de ", "het teken (1, 0 of -1) van ", "znak (1, 0 lub -1) z ", "o sinal (1, 0 ou -1) de ") }[n.name] ? { floor: L("l’arrondi inférieur de ", "the rounded-down value of ", "el redondeo hacia abajo de ", "de naar beneden afgeronde waarde van ", "zaokrąglenie w dół z ", "o arredondamento para baixo de "), ceil: L("l’arrondi supérieur de ", "the rounded-up value of ", "el redondeo hacia arriba de ", "de naar boven afgeronde waarde van ", "zaokrąglenie w górę z ", "o arredondamento para cima de "), abs: L("la valeur sans signe de ", "the unsigned value of ", "el valor sin signo de ", "de waarde zonder teken van ", "wartość bez znaku z ", "o valor sem sinal de "), sign: L("le signe (1, 0 ou -1) de ", "the sign (1, 0 or -1) of ", "el signo (1, 0 o -1) de ", "het teken (1, 0 of -1) van ", "znak (1, 0 lub -1) z ", "o sinal (1, 0 ou -1) de ") }[n.name] + `(${n.items.map(np).join(" ; ")})` : `${n.name}(${n.items.map(np).join(" ; ")})`;
        case "group": return n.items.map(np).join(L(" et ", " and ", " y ", " en ", " oraz ", " e ")) + (n.mod ? ` (${modSay(n.mod)})` : "");
        case "compare": return `${np(n.left)}, ${against(n.op, np(n.right))}`;
        case "custom": { const c = n.count, one = !c || (c.t === "num" && c.value === 1), name = n.link ? L(`de ${q(n.name)}`, `of ${q(n.name)}`, `de ${q(n.name)}`, `van ${q(n.name)}`, `z listy ${q(n.name)}`, `de ${q(n.name)}`) : q(n.name); return (one ? L(`un dé ${name}`, `a ${name} die`, `un dado ${name}`, `een dobbelsteen ${name}`, `kość ${name}`, `um dado ${name}`) : c.t === "num" ? L(`${c.value} dés ${name}`, `${c.value} ${name} dice`, `${c.value} dados ${name}`, `${c.value} dobbelstenen ${name}`, `${c.value} × kość ${name}`, `${c.value} dados ${name}`) : L(`des dés ${name} (nombre : ${np(c)})`, `${name} dice (how many: ${np(c)})`, `dados ${name} (número: ${np(c)})`, `dobbelstenen ${name} (aantal: ${np(c)})`, `kości ${name} (liczba: ${np(c)})`, `dados ${name} (quantidade: ${np(c)})`)) + (n.mods || []).map((m) => ` (${modSay(m)})`).join(""); }
        case "dice": {
          const c = n.count, one = !c || (c.t === "num" && c.value === 1), s = n.sides;
          const faces = s.t === "fate" ? L("Fate (-1, 0, +1)", "Fate (-1, 0, +1)") : s.t === "num" ? L(`à ${s.value} faces`, ``, `de ${s.value} caras`, `met ${s.value} zijden`, `o ${s.value} ściankach`, `de ${s.value} lados`) : L(`(nombre de faces : ${np(s)})`, `(number of sides: ${np(s)})`, `(número de caras: ${np(s)})`, `(aantal zijden: ${np(s)})`, `(liczba ścianek: ${np(s)})`, `(número de lados: ${np(s)})`);
          const head = diceSay(one, c && c.t === "num" ? np(c) : "", c ? np(c) : "", s.t === "num" ? s.value : 0, faces);
          return head + (n.mods || []).filter((m) => m.kind !== "?").map((m) => ` (${modSay(m)})`).join("");
        }
        case "ref": {
          const o = n.options, name = q(n.name), mod = o.useModifier;
          if (n.broken) return L("une référence illisible", "an unreadable reference", "una referencia ilegible", "een onleesbare verwijzing", "nieczytelne odwołanie", "uma referência ilegível");
          const plus = o.useAttachedAttributeMod ? L(", plus le modificateur de la caractéristique liée", ", plus the modifier of its attribute", ", más el modificador de su atributo", ", plus de modifier van het bijbehorende attribuut", ", plus modyfikator jej atrybutu", ", mais o modificador do atributo dela") : o.useAttachedAttribute ? L(", plus la caractéristique liée", ", plus its attribute", ", más su atributo", ", plus het bijbehorende attribuut", ", plus jej atrybut", ", mais o atributo dela") : "";
          if (n.call === "attribute") return mod ? L(`le modificateur de la caractéristique ${name}`, `the modifier of the ${name} attribute`, `el modificador del atributo ${name}`, `de modifier van het attribuut ${name}`, `modyfikator atrybutu ${name}`, `o modificador do atributo ${name}`) : L(`la caractéristique ${name}`, `the ${name} attribute`, `el atributo ${name}`, `het attribuut ${name}`, `atrybut ${name}`, `o atributo ${name}`);
          if (n.call === "skill") return (mod ? L(`le bonus de la compétence ${name}`, `the bonus of the ${name} skill`, `el bonificador de la habilidad ${name}`, `de bonus van de vaardigheid ${name}`, `premia umiejętności ${name}`, `o bônus da habilidade ${name}`) : L(`la compétence ${name}`, `the ${name} skill`, `la habilidad ${name}`, `de vaardigheid ${name}`, `umiejętność ${name}`, `a habilidade ${name}`)) + plus;
          if (n.call === "tracker") return o.useMaximum ? L(`le maximum du tracker ${name}`, `the maximum of the ${name} tracker`, `el máximo del tracker ${name}`, `het maximum van de tracker ${name}`, `maksimum trackera ${name}`, `o máximo do marcador ${name}`) : o.countTag ? L(`le nombre d’étiquettes ${q(o.countTag)} du tracker ${name}`, `the number of ${q(o.countTag)} tags of the ${name} tracker`, `el número de etiquetas ${q(o.countTag)} del tracker ${name}`, `het aantal labels ${q(o.countTag)} van de tracker ${name}`, `liczba etykiet ${q(o.countTag)} trackera ${name}`, `o número de etiquetas ${q(o.countTag)} do marcador ${name}`) : o.countUnique ? L(`le nombre d’étiquettes différentes du tracker ${name}`, `the number of different tags of the ${name} tracker`, `el número de etiquetas distintas del tracker ${name}`, `het aantal verschillende labels van de tracker ${name}`, `liczba różnych etykiet trackera ${name}`, `o número de etiquetas diferentes do marcador ${name}`) : L(`le tracker ${name}`, `the ${name} tracker`, `el tracker ${name}`, `de tracker ${name}`, `tracker ${name}`, `o marcador ${name}`);
          if (n.call === "sheetdata") return L(`le champ ${name} de la fiche`, `the ${name} field of the sheet`, `el campo ${name} de la ficha`, `het veld ${name} van het blad`, `pole ${name} karty`, `o campo ${name} da ficha`);
          if (n.call === "prompt") {
            const title = o.name ? q(o.name) : "", kind = (n.name || "value").toLowerCase();
            const bits = [title, o.default !== undefined ? L(`${o.default} proposé`, `${o.default} by default`, `${o.default} por defecto`, `standaard ${o.default}`, `domyślnie ${o.default}`, `${o.default} por padrão`) : "", o.min !== undefined ? `min. ${o.min}` : "", o.max !== undefined ? `max. ${o.max}` : ""].filter(Boolean).join(", ");
            return (kind === "skill" ? L("une compétence choisie au moment du jet", "a skill chosen when rolling", "una habilidad elegida al tirar", "een vaardigheid gekozen bij het werpen", "umiejętność wybierana przy rzucie", "uma habilidade escolhida ao rolar") : kind === "attribute" ? L("une caractéristique choisie au moment du jet", "an attribute chosen when rolling", "un atributo elegido al tirar", "een attribuut gekozen bij het werpen", "atrybut wybierany przy rzucie", "um atributo escolhido ao rolar") : L("une valeur demandée au moment du jet", "a value asked when rolling", "un valor pedido al tirar", "een waarde gevraagd bij het werpen", "wartość podawana przy rzucie", "um valor pedido ao rolar")) + (bits ? ` (${bits})` : "") + plus;
          }
          const which = n.name === "skill" ? L("la compétence cliquée", "the clicked skill", "la habilidad pulsada", "de aangeklikte vaardigheid", "kliknięta umiejętność", "a habilidade clicada") : n.name === "attribute" ? L("la caractéristique cliquée", "the clicked attribute", "el atributo pulsado", "het aangeklikte attribuut", "kliknięty atrybut", "o atributo clicado") : L("ce sur quoi on a cliqué, caractéristique ou compétence", "the attribute or skill that was clicked", "el atributo o la habilidad que se ha pulsado", "het attribuut of de vaardigheid waarop is geklikt", "kliknięty atrybut lub umiejętność", "o atributo ou a habilidade em que se clicou");
          return short((n.call === "currentMod" || mod ? L("le modificateur de ", "the modifier of ", "el modificador de ", "de modifier van ", "modyfikator: ", "o modificador de ") : "") + which) + plus;
        }
        default: return "…";
      }
    }
    const first = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    function sentence(n) {
      if (n.t === "pools") return n.parts.map((p, k) => (p.plus ? (p.take ? L("Retirez ", "Take away ", "Reste ", "Trek af: ", "Odejmij: ", "Subtraia ") : L("Ajoutez ", "Add ", "Sume ", "Tel op: ", "Dodaj: ", "Some ")) + np(p.plus) + "." : (k ? (p.take ? L("Retirez ceux de ", "Take away those of ", "Reste los de ", "Trek de successen af van ", "Odejmij sukcesy: ", "Subtraia os de ") : L("Ajoutez ceux de ", "Add those of ", "Sume los de ", "Tel de successen op van ", "Dodaj sukcesy: ", "Some os de ")) : L("Comptez les succès de ", "Count the successes of ", "Cuente los éxitos de ", "Tel de successen van ", "Policz sukcesy: ", "Conte os sucessos de ")) + np(p.left) + L(" : chaque dé ", ": each die that is ", ": cada dado ", ": elke dobbelsteen met ", ", każda kość z wynikiem ", ": cada dado ") + against(p.op, np(p.right)) + ".")).join(" ").replace(/\bde un /g, "d’un ");
      const roll = (x) => (hasDice(x) ? L("Lancez ", "Roll ", "Lance ", "Werp ", "Rzuć: ", "Role ") : L("Prenez ", "Take ", "Tome ", "Neem ", "Weź: ", "Pegue ")) + np(x);
      if (n.t !== "compare") return roll(n) + "." + (n.t === "ref" && /^(attribute|skill)$/.test(n.call) ? L(" S’il s’agit d’un dé, il est lancé.", " If it is a die, it is rolled.", " Si es un dado, se lanza.", " Als het een dobbelsteen is, wordt die geworpen.", " Jeśli to kość, wykonuje się nią rzut.", " Se for um dado, ele é rolado.") : "");
      const left = n.left, goal = against(n.op, np(n.right));
      const single = left.t === "dice" && keptOf(left) === 1 && !left.mods.some((m) => m.kind === "!"), each = (left.t === "dice" && !single) || (left.t === "group" && left.items.length > 1 && !(left.mod && /^k/.test(left.mod.kind) && left.mod.n === 1));
      const more = n.extra.map((x) => " " + first(x) + ".").join("");
      if (each || more) return roll(left) + L(`. Chaque dé ${goal} compte un succès.`, `. Each die that is ${goal} counts as a success.`, `. Cada dado ${goal} cuenta como un éxito.`, `. Elke dobbelsteen met ${goal} telt als een succes.`, `. Każda kość z wynikiem ${goal} to sukces.`, `. Cada dado ${goal} conta como um sucesso.`) + more;
      return roll(left) + L(`. C’est réussi si le résultat est ${goal}.`, `. It succeeds if the result is ${goal}.`, `. Es un éxito si el resultado es ${goal}.`, `. Het lukt als het resultaat ${goal} is.`, `. Sukces, jeśli wynik to ${goal}.`, `. É um sucesso se o resultado for ${goal}.`);
    }

    // ----- The whole line -----
    const start = /^\s*(\/(?:r|roll|gmroll)\b\s*)/i.exec(text);
    if (start) { wrong(0, start[0].length, L("Dans une action, on écrit la formule seule, sans /roll.", "In an action, write the formula alone, without /roll.", "En una acción, escriba la fórmula sola, sin /roll.", "Schrijf in een actie alleen de formule, zonder /roll.", "W akcji wpisz samą formułę, bez /roll.", "Em uma ação, escreva só a fórmula, sem /roll."), [0, start[0].length, ""], "warn"); i = start[0].length; }
    skip();
    if (i >= text.length) return { pieces: [], sentence: "", problems: [], label: "", empty: true };
    if (names.follows && text[i] === "+") { piece(i, i + 1, "sign", L("s’ajoute au premier jet", "added to the first roll", "se suma a la primera tirada", "wordt bij de eerste worp opgeteld", "dodawane do pierwszego rzutu", "soma-se à primeira rolagem")); i++; skip(); } // a reroll is put after the formula
    if (/^[-−–]/.test(text.slice(i))) wrong(i, i + 1, L("Alchemy refuse une formule qui commence par un signe moins.", "Alchemy refuses a formula that starts with a minus sign.", "Alchemy rechaza una fórmula que empieza con un signo menos.", "Alchemy weigert een formule die met een minteken begint.", "Alchemy odrzuca formułę, która zaczyna się od minusa.", "O Alchemy recusa uma fórmula que começa com um sinal de menos."), [i, i, "0"]);
    const tree = whole();
    let label = "";
    for (let guard = 0; guard < 200; guard++) {
      skip();
      if (i >= text.length) break;
      let gap = i; while (gap > 0 && SPACE.test(text[gap - 1])) gap--;
      const c = text[i];
      if (/[)\]}]/.test(c)) { wrong(i, i + 1, L(`Ce signe ${q(c)} ne ferme rien.`, `This ${q(c)} closes nothing.`, `Este signo ${q(c)} no cierra nada.`, `Dit teken ${q(c)} sluit niets.`, `Ten znak ${q(c)} niczego nie zamyka.`, `Este sinal ${q(c)} não fecha nada.`), [i, i + 1, ""]); i++; const s = sign(1) || sign(2); if (s) { i++; sum(); } compare() && sum(); continue; }
      if (i > gap && !/^[\d[({$]/.test(text.slice(i))) { label = text.slice(i).trim(); piece(i, text.length, "label", L("texte affiché avec le jet, sans effet sur lui", "text shown with the roll, with no effect on it", "texto mostrado con la tirada, sin efecto sobre ella", "tekst die bij de worp staat, zonder invloed erop", "tekst pokazywany przy rzucie, bez wpływu na niego", "texto mostrado com a rolagem, sem efeito sobre ela")); break; }
      if (/^[\d[({$]/.test(text.slice(i))) { const at = i; sum(); wrong(at, i, L("Il manque un signe de calcul avant ce morceau.", "A calculation sign is missing before this part.", "Falta un signo de cálculo antes de esta parte.", "Er ontbreekt een rekenteken voor dit deel.", "Brakuje znaku działania przed tym fragmentem.", "Falta um sinal de cálculo antes desta parte."), [gap, at, "+"]); continue; }
      wrong(i, text.length, L("Alchemy ne comprend pas la fin de la formule.", "Alchemy does not understand the end of the formula.", "Alchemy no entiende el final de la fórmula.", "Alchemy begrijpt het einde van de formule niet.", "Alchemy nie rozumie końca formuły.", "O Alchemy não entende o fim da fórmula."), null); break;
    }
    pieces.sort((a, b) => a.from - b.from || b.to - a.to);
    problems.sort((a, b) => a.from - b.from);
    return { pieces, sentence: first(sentence(tree)), problems, label };
  }
  // Every correction the reader is sure of, one after the other. Returns the same text when there is nothing to correct
  function mendFormula(text, names, lang) {
    for (let n = 0; n < 25; n++) {
      const p = readFormula(text, names, lang).problems.find((x) => x.fix);
      if (!p) break;
      const next = text.slice(0, p.fix[0]) + p.fix[2] + text.slice(p.fix[1]);
      if (next === text) break;
      text = next;
    }
    return text;
  }
  // ---------- The recipes: dice mechanics tried in Alchemy, whatever the game ----------
  // Each: { id, family, name, about, fields, write(v) => formula, note }. A field: { key, type, label, value, options, min, max, when(v) }.
  // type "stat": { from: "attribute" | "skill" | "current" | "number" | "none", name, number }; `from` of the field lists what is offered.
  const TRIED = "1.52"; // the version of Alchemy they were rolled in
  function makeRecipes(T) {
    const number = (key, label, value, min = 1, max = 999, when) => ({ key, type: "number", label, value, min, max, when });
    const stat = (key, label, from = ["attribute", "skill", "current"], start = from[0], number = 3) => ({ key, type: "stat", label, from, value: { from: start, name: "", number } });
    const choice = (key, label, options, when) => ({ key, type: "choice", label, options, value: options[0][0], when });
    const tracker = (key, label, value) => ({ key, type: "tracker", label, value });
    const luck = () => choice("luck", T("Jet", "Roll", "Tirada", "Worp", "Rzut", "Rolagem"), [["", T("Normal", "Normal", "Normal", "Normaal", "Normalny", "Normal")], ["adv", T("Avantage", "Advantage", "Ventaja", "Voordeel", "Przewaga", "Vantagem")], ["dis", T("Désavantage", "Disadvantage", "Desventaja", "Nadeel", "Utrudnienie", "Desvantagem")]]);
    const goal = (start = "", value = 12) => [choice("goal", T("Seuil à atteindre", "Target to reach", "Objetivo que alcanzar", "Doel om te halen", "Próg do osiągnięcia", "Alvo a alcançar"), [["", T("Aucun", "None", "Ninguno", "Geen", "Brak", "Nenhum")], ["fixed", T("Fixe", "Fixed", "Fijo", "Vast", "Stały", "Fixo")], ["asked", T("Demandé au joueur", "Asked", "Preguntado al jugador", "Gevraagd aan de speler", "Podaje gracz", "Perguntado ao jogador")]].sort((a, b) => (b[0] === start) - (a[0] === start))), number("target", T("Valeur du seuil", "Target value", "Valor del objetivo", "Waarde van het doel", "Wartość progu", "Valor do alvo"), value, 0, 999, (v) => !!v.goal)];
    const bonus = (start = "none") => stat("bonus", T("Bonus", "Bonus", "Bonificador", "Bonus", "Premia", "Bônus"), ["none", "attribute", "skill", "current"], start);
    const ask = (name, start = 0, more = "") => `[$prompt(value, {name: "${name}", default: ${start}${more}})]`;
    const extra = (key, label) => choice(key, label, [["", T("Aucun", "None", "Ninguno", "Geen", "Brak", "Nenhum")], ["asked", T("Demandé au joueur", "Asked", "Preguntado al jugador", "Gevraagd aan de speler", "Podaje gracz", "Perguntado ao jogador")]]);
    const S = (s) => ({ attribute: `[$attribute(${s.name})]`, skill: `[$skill(${s.name})]`, current: "[$current]", number: String(s.number), none: "" })[s.from];
    const plus = (s) => (s.from === "none" ? "" : "+" + S(s));
    const aim = (v) => (!v.goal ? "" : ">=" + (v.goal === "fixed" ? v.target : ask(T("Difficulté", "Difficulty", "Dificultad", "Moeilijkheid", "Trudność", "Dificuldade"), v.target)));
    return [
      { id: "under", family: "test", name: T("Réussir sous une valeur", "Roll under a value", "Sacar menos que un valor", "Onder een waarde werpen", "Wynik poniżej wartości", "Tirar menos que um valor"), about: T("Un dé, réussi s’il fait la valeur ou moins (comme dans Dragonbane)", "One die, a success at the value or less (as in Dragonbane)", "Un dado, éxito si saca el valor o menos (como en Dragonbane)", "Eén dobbelsteen, een succes bij de waarde of minder (zoals in Dragonbane)", "Jedna kość, sukces przy wartości lub mniej (jak w Dragonbane)", "Um dado, sucesso se der o valor ou menos (como em Dragonbane)"),
        fields: [number("faces", T("Faces du dé", "Sides of the die", "Caras del dado", "Zijden van de dobbelsteen", "Ścianki kości", "Lados do dado"), 20, 2), luck(), stat("stat", T("Valeur à ne pas dépasser", "Value not to exceed", "Valor que no superar", "Waarde die je niet mag overschrijden", "Wartość, której nie wolno przekroczyć", "Valor a não ultrapassar")), extra("more", T("Modificateur de la valeur", "Modifier of the value", "Modificador del valor", "Modificator van de waarde", "Modyfikator wartości", "Modificador do valor"))],
        write: (v) => `${{ "": "1", adv: "2", dis: "2" }[v.luck]}d${v.faces}${{ "": "", adv: "kl1", dis: "kh1" }[v.luck]}<=${v.more ? `(${S(v.stat)}+${ask(T("Modificateur", "Modifier", "Modificador", "Modificator", "Modyfikator", "Modificador"))})` : S(v.stat)}`,
        note: (v) => (v.more ? T("Le joueur peut donner un nombre négatif. Les parenthèses sont voulues : sans elles, le modificateur fausse le jet.", "The player may give a negative number. The round brackets are on purpose: without them, the modifier makes the roll wrong.", "El jugador puede dar un número negativo. Los paréntesis son intencionados: sin ellos, el modificador falsea la tirada.", "De speler mag een negatief getal geven. De ronde haken zijn met opzet: zonder klopt de worp niet door de modificator.", "Gracz może podać liczbę ujemną. Nawiasy są celowe: bez nich modyfikator zafałszuje rzut.", "O jogador pode dar um número negativo. Os parênteses são propositais: sem eles, o modificador falseia a rolagem.") : "") },
      { id: "over", family: "test", name: T("Dé plus bonus", "Die plus bonus", "Dado más bonificador", "Dobbelsteen plus bonus", "Kość plus premia", "Dado mais bônus"), about: T("Un dé et une valeur, avec ou sans seuil (comme dans D&D)", "One die and a value, with or without a target (as in D&D)", "Un dado y un valor, con o sin objetivo (como en D&D)", "Eén dobbelsteen en een waarde, met of zonder doel (zoals in D&D)", "Jedna kość i wartość, z progiem lub bez (jak w D&D)", "Um dado e um valor, com ou sem alvo (como em D&D)"),
        fields: [number("faces", T("Faces du dé", "Sides of the die", "Caras del dado", "Zijden van de dobbelsteen", "Ścianki kości", "Lados do dado"), 20, 2), luck(), stat("stat", T("Valeur ajoutée", "Value added", "Valor sumado", "Toegevoegde waarde", "Dodawana wartość", "Valor somado")), extra("more", T("Bonus en plus", "Extra bonus", "Bonificador adicional", "Extra bonus", "Dodatkowa premia", "Bônus adicional")), ...goal()],
        write: (v) => `${{ "": "1", adv: "2", dis: "2" }[v.luck]}d${v.faces}${{ "": "", adv: "kh1", dis: "kl1" }[v.luck]}+${S(v.stat)}${v.more ? "+" + ask(T("Bonus", "Bonus", "Bonificador", "Bonus", "Premia", "Bônus")) : ""}${aim(v)}` },
      { id: "sum", family: "test", name: T("Additionner des dés, par paliers", "Add dice, with tiers", "Sumar dados, por tramos", "Dobbelstenen optellen, met niveaus", "Suma kości, z progami", "Somar dados, por faixas"), about: T("2d6 plus une valeur (comme dans Apocalypse World)", "2d6 plus a value (as in Apocalypse World)", "2d6 más un valor (como en Apocalypse World)", "2d6 plus een waarde (zoals in Apocalypse World)", "2d6 plus wartość (jak w Apocalypse World)", "2d6 mais um valor (como em Apocalypse World)"),
        fields: [number("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), 2, 1, 99), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2), bonus("attribute"), ...goal()],
        write: (v) => `${v.dice}d${v.faces}${plus(v.bonus) || (v.goal ? "+0" : "")}${aim(v)}`,
        note: (v) => (v.goal ? (v.bonus.from === "none" ? T("Le « +0 » est voulu : sans lui, Alchemy compare chaque dé au lieu du total.", "The “+0” is on purpose: without it, Alchemy compares each die instead of the total.", "El «+0» es intencionado: sin él, Alchemy compara cada dado en lugar del total.", "De “+0” is met opzet: zonder vergelijkt Alchemy elke dobbelsteen in plaats van het totaal.", "„+0” jest celowe: bez niego Alchemy porównuje każdą kość zamiast sumy.", "O “+0” é proposital: sem ele, o Alchemy compara cada dado em vez do total.") : "") : T("Pour les paliers, remplissez « Levels of Success » (Niveaux de réussite) dans l’action : par exemple 6 ou moins, 7 à 9, 10 ou plus.", "For the tiers, fill in “Levels of Success” in the action: for example 6 or less, 7 to 9, 10 or more.", "Para los tramos, rellene «Levels of Success» (Niveles de éxito) en la acción: por ejemplo 6 o menos, de 7 a 9, 10 o más.", "Vul voor de niveaus “Levels of Success” (Succesniveaus) in de actie in: bijvoorbeeld 6 of minder, 7 tot 9, 10 of meer.", "Progi wpisz w akcji w „Levels of Success” (Poziomy sukcesu): na przykład 6 lub mniej, od 7 do 9, 10 lub więcej.", "Para as faixas, preencha “Levels of Success” (Níveis de sucesso) na ação: por exemplo 6 ou menos, 7 a 9, 10 ou mais.")) },
      { id: "keep", family: "several", name: T("Lancer plusieurs dés, en garder", "Roll several dice, keep some", "Lanzar varios dados, conservar algunos", "Meerdere dobbelstenen werpen, een paar houden", "Rzuć kilkoma kośćmi, zachowaj część", "Rolar vários dados, manter alguns"), about: T("Les plus hauts ou les plus bas, additionnés (comme les caractéristiques de D&D)", "The highest or the lowest, added up (like the ability scores of D&D)", "Los más altos o los más bajos, sumados (como las características de D&D)", "De hoogste of de laagste, opgeteld (zoals de eigenschappen in D&D)", "Najwyższe lub najniższe, zsumowane (jak cechy w D&D)", "Os maiores ou os menores, somados (como os atributos de D&D)"),
        fields: [number("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), 4, 1, 99), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2), number("kept", T("Dés gardés", "Dice kept", "Dados conservados", "Dobbelstenen die je houdt", "Zachowane kości", "Dados mantidos"), 3, 1, 99), choice("which", T("On garde", "Which ones", "Cuáles", "Welke", "Które", "Quais"), [["kh", T("Les plus hauts", "The highest", "Los más altos", "De hoogste", "Najwyższe", "Os maiores")], ["kl", T("Les plus bas", "The lowest", "Los más bajos", "De laagste", "Najniższe", "Os menores")]]), bonus(), ...goal()],
        write: (v) => `${v.dice}d${v.faces}${v.which}${v.kept}${plus(v.bonus) || (v.goal && v.kept > 1 ? "+0" : "")}${aim(v)}`,
        note: (v) => (v.goal && v.kept > 1 && v.bonus.from === "none" ? T("Le « +0 » est voulu : sans lui, Alchemy compare chaque dé au lieu du total.", "The “+0” is on purpose: without it, Alchemy compares each die instead of the total.", "El «+0» es intencionado: sin él, Alchemy compara cada dado en lugar del total.", "De “+0” is met opzet: zonder vergelijkt Alchemy elke dobbelsteen in plaats van het totaal.", "„+0” jest celowe: bez niego Alchemy porównuje każdą kość zamiast sumy.", "O “+0” é proposital: sem ele, o Alchemy compara cada dado em vez do total.") : "") },
      { id: "pool", family: "several", name: T("Groupe de dés, compter les succès", "Dice pool, count the successes", "Reserva de dados, contar los éxitos", "Dobbelstenenpoel, successen tellen", "Pula kości, licz sukcesy", "Parada de dados, contar os sucessos"), about: T("Chaque dé assez haut compte un succès (comme dans Vaesen ou Shadowrun)", "Each die that is high enough is a success (as in Vaesen or Shadowrun)", "Cada dado lo bastante alto es un éxito (como en Vaesen o Shadowrun)", "Elke dobbelsteen die hoog genoeg is, is een succes (zoals in Vaesen of Shadowrun)", "Każda wystarczająco wysoka kość to sukces (jak w Vaesen lub Shadowrun)", "Cada dado alto o bastante é um sucesso (como em Vaesen ou Shadowrun)"),
        fields: [stat("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), ["attribute", "skill", "current", "number"]), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2), stat("more", T("Dés en plus", "More dice", "Dados de más", "Extra dobbelstenen", "Dodatkowe kości", "Dados a mais"), ["none", "attribute", "skill", "asked"]), number("success", T("Succès à partir de", "A success from", "Éxito a partir de", "Succes vanaf", "Sukces od", "Sucesso a partir de"), 5, 1), choice("explode", T("Au maximum", "At the maximum", "En el máximo", "Op het maximum", "Przy maksimum", "No máximo do dado"), [["", T("Rien de plus", "Nothing more", "Nada más", "Niets extra", "Nic więcej", "Nada mais")], ["yes", T("On lance un dé de plus", "Roll one more die", "Se lanza un dado más", "Nog een dobbelsteen werpen", "Rzut kolejną kością", "Rola mais um dado")], ["double", T("Compte deux succès", "Counts as two successes", "Cuenta como dos éxitos", "Telt als twee successen", "Liczy się jako dwa sukcesy", "Conta como dois sucessos")], ["both", T("Les deux", "Both", "Ambos", "Allebei", "Jedno i drugie", "Os dois")]]), choice("ones", T("Sur un 1", "On a 1", "Con un 1", "Bij een 1", "Przy 1", "Com um 1"), [["", T("Rien de plus", "Nothing more", "Nada más", "Niets extra", "Nic więcej", "Nada mais")], ["yes", T("Retire un succès", "Takes a success away", "Quita un éxito", "Haalt een succes weg", "Odbiera jeden sukces", "Retira um sucesso")]]), extra("auto", T("Succès d’office", "Automatic successes", "Éxitos automáticos", "Automatische successen", "Automatyczne sukcesy", "Sucessos automáticos"))],
        // +2 right after the target would raise it: "f=0", which touches no die, stands in between when nothing else does
        write: (v) => { const more = v.more.from === "asked" ? ask(T("Dés en plus", "More dice", "Dados de más", "Extra dobbelstenen", "Dodatkowe kości", "Dados a mais")) : S(v.more), end = (/double|both/.test(v.explode) ? `>=${v.faces}:2` : "") + (v.ones ? "f=1" : ""); return `${more ? `(${S(v.dice)}+${more})` : S(v.dice)}d${v.faces}${/yes|both/.test(v.explode) ? "!=" + v.faces : ""}>=${v.success}${end}${v.auto ? (end ? "" : "f=0") + "+" + ask(T("Succès d’office", "Automatic successes", "Éxitos automáticos", "Automatische successen", "Automatyczne sukcesy", "Sucessos automáticos")) : ""}`; },
        note: (v) => [v.ones ? T("Le nombre de succès peut descendre sous 0.", "The number of successes can go below 0.", "El número de éxitos puede bajar de 0.", "Het aantal successen kan onder 0 komen.", "Liczba sukcesów może spaść poniżej 0.", "O número de sucessos pode ficar abaixo de 0.") : "", v.auto && !v.ones && !/double|both/.test(v.explode) ? T("Le « f=0 » est voulu : sans lui, Alchemy ajoute les succès d’office au seuil.", "The “f=0” is on purpose: without it, Alchemy adds the automatic successes to the target.", "El «f=0» es intencionado: sin él, Alchemy suma los éxitos automáticos al objetivo.", "De “f=0” is met opzet: zonder telt Alchemy de automatische successen bij het doel op.", "„f=0” jest celowe: bez niego Alchemy dodaje automatyczne sukcesy do progu.", "O “f=0” é proposital: sem ele, o Alchemy soma os sucessos automáticos ao alvo.") : ""].filter(Boolean).join(" ") },
      { id: "below", family: "several", name: T("Plusieurs dés sous une valeur", "Several dice under a value", "Varios dados por debajo de un valor", "Meerdere dobbelstenen onder een waarde", "Kilka kości poniżej wartości", "Vários dados abaixo de um valor"), about: T("Chaque dé assez bas compte un succès (comme dans Dune)", "Each die that is low enough is a success (as in Dune)", "Cada dado lo bastante bajo es un éxito (como en Dune)", "Elke dobbelsteen die laag genoeg is, is een succes (zoals in Dune)", "Każda wystarczająco niska kość to sukces (jak w Dune)", "Cada dado baixo o bastante é um sucesso (como em Dune)"),
        fields: [stat("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), ["number", "asked"], "number", 2), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 20, 2), stat("stat", T("Valeur à ne pas dépasser", "Value not to exceed", "Valor que no superar", "Waarde die je niet mag overschrijden", "Wartość, której nie wolno przekroczyć", "Valor a não ultrapassar")), stat("plus", T("On y ajoute", "Added to it", "Se le suma", "Daarbij opgeteld", "Dodaj do niej", "Soma-se a ele"), ["none", "attribute", "skill"], "skill"), stat("double", T("Deux succès jusqu’à", "Two successes up to", "Dos éxitos hasta", "Twee successen tot en met", "Dwa sukcesy do", "Dois sucessos até"), ["number", "skill"], "number", 1)],
        write: (v) => `${v.dice.from === "asked" ? ask(T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), v.dice.number, ", min: 1, max: 5") : S(v.dice)}d${v.faces}<=${v.plus.from === "none" ? S(v.stat) : `(${S(v.stat)}+${S(v.plus)})`}<=${S(v.double)}:2` },
      { id: "best", family: "several", name: T("Autant de dés que la valeur, garder le meilleur", "As many dice as the value, keep the best", "Tantos dados como el valor, conservar el mejor", "Zoveel dobbelstenen als de waarde, de beste houden", "Tyle kości, ile wynosi wartość, zachowaj najlepszą", "Tantos dados quanto o valor, manter o melhor"), about: T("Plus la valeur est haute, plus on a de chances (comme dans Blades in the Dark)", "The higher the value, the better the chances (as in Blades in the Dark)", "Cuanto más alto el valor, más posibilidades (como en Blades in the Dark)", "Hoe hoger de waarde, hoe meer kans (zoals in Blades in the Dark)", "Im wyższa wartość, tym większe szanse (jak w Blades in the Dark)", "Quanto maior o valor, maiores as chances (como em Blades in the Dark)"),
        fields: [stat("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados")), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2), ...goal()],
        write: (v) => `${S(v.dice)}d${v.faces}kh1${aim(v)}`,
        note: (v) => T(`À 0 dé, le jet donne 0. Pour lancer deux dés et garder le pire, comme dans Blades in the Dark, choisissez « Conditional Logic » dans l’action et mettez 2d${v.faces}kl1 pour ce cas.`, `With 0 dice, the roll gives 0. To roll two dice and keep the worst, as in Blades in the Dark, choose “Conditional Logic” in the action and put 2d${v.faces}kl1 for that case.`, `Con 0 dados, la tirada da 0. Para lanzar dos dados y conservar el peor, como en Blades in the Dark, elija «Conditional Logic» en la acción y ponga 2d${v.faces}kl1 para ese caso.`, `Met 0 dobbelstenen geeft de worp 0. Om twee dobbelstenen te werpen en de slechtste te houden, zoals in Blades in the Dark, kies je “Conditional Logic” in de actie en zet je 2d${v.faces}kl1 voor dat geval.`, `Przy 0 kości rzut daje 0. Aby rzucić dwiema kośćmi i zachować gorszą, jak w Blades in the Dark, wybierz w akcji „Conditional Logic” i wpisz dla tego przypadku 2d${v.faces}kl1.`, `Com 0 dados, a rolagem dá 0. Para rolar dois dados e manter o pior, como em Blades in the Dark, escolha “Conditional Logic” na ação e coloque 2d${v.faces}kl1 para esse caso.`) },
      { id: "two", family: "several", name: T("Deux dés différents", "Two different dice", "Dos dados distintos", "Twee verschillende dobbelstenen", "Dwie różne kości", "Dois dados diferentes"), about: T("Garder le meilleur (Savage Worlds) ou compter les succès (Blade Runner)", "Keep the best (Savage Worlds) or count the successes (Blade Runner)", "Conservar el mejor (Savage Worlds) o contar los éxitos (Blade Runner)", "De beste houden (Savage Worlds) of de successen tellen (Blade Runner)", "Zachowaj lepszą (Savage Worlds) albo licz sukcesy (Blade Runner)", "Manter o melhor (Savage Worlds) ou contar os sucessos (Blade Runner)"),
        fields: [stat("one", T("Taille du premier dé", "Size of the first die", "Tamaño del primer dado", "Grootte van de eerste dobbelsteen", "Rozmiar pierwszej kości", "Tamanho do primeiro dado"), ["number", "attribute", "skill", "current"], "number", 8), stat("two", T("Taille du second dé", "Size of the second die", "Tamaño del segundo dado", "Grootte van de tweede dobbelsteen", "Rozmiar drugiej kości", "Tamanho do segundo dado"), ["number", "attribute", "skill"], "number", 6), choice("how", T("On veut", "You want", "Se busca", "Wat je wilt", "Co ma się liczyć", "O que se quer"), [["best", T("Le meilleur des deux", "The best of the two", "El mejor de los dos", "De beste van de twee", "Lepsza z dwóch", "O melhor dos dois")], ["count", T("Compter les succès", "Count the successes", "Contar los éxitos", "De successen tellen", "Liczba sukcesów", "Contar os sucessos")]]),
          choice("explode", T("Au maximum", "At the maximum", "En el máximo", "Op het maximum", "Przy maksimum", "No máximo do dado"), [["", T("Rien de plus", "Nothing more", "Nada más", "Niets extra", "Nic więcej", "Nada mais")], ["yes", T("On relance et on ajoute", "Roll again and add", "Se vuelve a lanzar y se suma", "Opnieuw werpen en optellen", "Rzut ponowny i dodanie", "Rola de novo e soma")]], (v) => v.how === "best"), ...goal().map((f) => ({ ...f, when: (v) => v.how === "best" && (!f.when || f.when(v)) })),
          number("success", T("Succès à partir de", "A success from", "Éxito a partir de", "Succes vanaf", "Sukces od", "Sucesso a partir de"), 6, 1, 999, (v) => v.how === "count"), number("double", T("Deux succès à partir de", "Two successes from", "Dos éxitos a partir de", "Twee successen vanaf", "Dwa sukcesy od", "Dois sucessos a partir de"), 10, 1, 999, (v) => v.how === "count")],
        write: (v) => { const x = v.how === "best" && v.explode ? "!" : "", pair = `{1d${S(v.one)}${x},1d${S(v.two)}${x}}`; return v.how === "count" ? `${pair}>=${v.success}>=${v.double}:2` : `${pair}kh1${aim(v)}`; },
        note: (v) => (v.one.from !== "number" || v.two.from !== "number" ? T("La valeur de la fiche doit être la taille du dé : 8 pour un d8.", "The value on the sheet must be the size of the die: 8 for a d8.", "El valor de la ficha debe ser el tamaño del dado: 8 para un d8.", "De waarde op het blad moet de grootte van de dobbelsteen zijn: 8 voor een d8.", "Wartość na karcie musi być rozmiarem kości: 8 dla d8.", "O valor na ficha deve ser o tamanho do dado: 8 para um d8.") : "") },
      { id: "d66", family: "more", name: T("d66", "d66"), about: T("Un dé pour les dizaines, un pour les unités (comme les tables de Vaesen)", "One die for the tens, one for the units (like the tables of Vaesen)", "Un dado para las decenas, otro para las unidades (como las tablas de Vaesen)", "Eén dobbelsteen voor de tientallen, één voor de eenheden (zoals de tabellen van Vaesen)", "Jedna kość na dziesiątki, jedna na jedności (jak tabele w Vaesen)", "Um dado para as dezenas, outro para as unidades (como as tabelas de Vaesen)"),
        fields: [number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2, 9), choice("digits", T("Chiffres", "Digits", "Cifras", "Cijfers", "Cyfry", "Algarismos"), [["2", T("Deux, de 11 à 66", "Two, from 11 to 66", "Dos, de 11 a 66", "Twee, van 11 tot 66", "Dwie, od 11 do 66", "Dois, de 11 a 66")], ["3", T("Trois, de 111 à 666", "Three, from 111 to 666", "Tres, de 111 a 666", "Drie, van 111 tot 666", "Trzy, od 111 do 666", "Três, de 111 a 666")]])],
        write: (v) => `${v.digits === "3" ? `1d${v.faces}*100+` : ""}1d${v.faces}*10+1d${v.faces}`,
        note: () => T("Le total sert de numéro de ligne dans une table.", "The total is the number of a line in a table.", "El total sirve de número de línea en una tabla.", "Het totaal is het regelnummer in een tabel.", "Suma służy jako numer wiersza w tabeli.", "O total serve de número de linha em uma tabela.") },
      { id: "explode", family: "several", name: T("Dés explosifs", "Exploding dice", "Dados explosivos", "Exploderende dobbelstenen", "Kości eksplodujące", "Dados explosivos"), about: T("Au maximum, le dé est relancé et s’ajoute (comme les dégâts de Savage Worlds)", "At the maximum, the die is rolled again and added (like the damage of Savage Worlds)", "En el máximo, el dado se vuelve a lanzar y se suma (como el daño de Savage Worlds)", "Op het maximum wordt de dobbelsteen opnieuw geworpen en opgeteld (zoals de schade in Savage Worlds)", "Przy maksimum rzuca się kością ponownie i dodaje wynik (jak obrażenia w Savage Worlds)", "No máximo, o dado é rolado de novo e somado (como o dano de Savage Worlds)"),
        fields: [number("dice", T("Nombre de dés", "Number of dice", "Número de dados", "Aantal dobbelstenen", "Liczba kości", "Número de dados"), 2, 1, 99), number("faces", T("Faces des dés", "Sides of the dice", "Caras de los dados", "Zijden van de dobbelstenen", "Ścianki kości", "Lados dos dados"), 6, 2), bonus(), ...goal()],
        write: (v) => `${v.dice}d${v.faces}!${plus(v.bonus) || (v.goal ? "+0" : "")}${aim(v)}`,
        note: (v) => (v.goal && v.bonus.from === "none" ? T("Le « +0 » est voulu : sans lui, Alchemy prend le seuil pour un réglage de l’explosion.", "The “+0” is on purpose: without it, Alchemy takes the target for a setting of the explosion.", "El «+0» es intencionado: sin él, Alchemy toma el objetivo por un ajuste de la explosión.", "De “+0” is met opzet: zonder ziet Alchemy het doel als een instelling van de explosie.", "„+0” jest celowe: bez niego Alchemy bierze próg za ustawienie eksplozji.", "O “+0” é proposital: sem ele, o Alchemy toma o alvo por um ajuste da explosão.") : "") },
      { id: "usage", family: "more", name: T("Dé d’usure", "Usage die", "Dado de desgaste", "Gebruiksdobbelsteen", "Kość zużycia", "Dado de uso"), about: T("Un dé qui rétrécit, tenu par un tracker (comme dans The Black Hack)", "A die that shrinks, held by a tracker (as in The Black Hack)", "Un dado que se reduce, llevado por un tracker (como en The Black Hack)", "Een dobbelsteen die krimpt, bijgehouden door een tracker (zoals in The Black Hack)", "Malejąca kość, zapisana w trackerze (jak w The Black Hack)", "Um dado que encolhe, controlado por um marcador (como em The Black Hack)"),
        fields: [tracker("tracker", T("Tracker", "Tracker", "Tracker", "Tracker", "Tracker", "Marcador"), T("Usure", "Usage", "Desgaste", "Gebruik", "Zużycie", "Uso")), choice("how", T("Le tracker contient", "The tracker holds", "El tracker contiene", "De tracker bevat", "Tracker zawiera", "O marcador contém"), [["pips", T("Des cases à cocher", "Pips", "Marcadores (pips)", "Pips", "Znaczniki (pips)", "Pontos (pips)")], ["size", T("La taille du dé", "The size of the die", "El tamaño del dado", "De grootte van de dobbelsteen", "Rozmiar kości", "O tamanho do dado")]])],
        write: (v) => (v.how === "pips" ? `1d(2+2*[$tracker(${v.tracker})])` : `1d[$tracker(${v.tracker})]`),
        note: (v) => (v.how === "pips" ? T("5 cases cochées = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ", "5 pips = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ", "5 marcadores = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ", "5 pips = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ", "5 znaczników = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ", "5 pontos = d12, 4 = d10, 3 = d8, 2 = d6, 1 = d4. ") : "") + T("Dans l’action, « Levels of Success » (Niveaux de réussite) peut nommer les résultats 1 à 3, par exemple « Le dé baisse ». La baisse elle-même se fait à la main.", "In the action, “Levels of Success” can name the results 1 to 3, for example “The die shrinks”. Lowering it is done by hand.", "En la acción, «Levels of Success» (Niveles de éxito) puede nombrar los resultados de 1 a 3, por ejemplo «El dado se reduce». Reducirlo se hace a mano.", "In de actie kan “Levels of Success” (Succesniveaus) de resultaten 1 tot 3 een naam geven, bijvoorbeeld “De dobbelsteen krimpt”. Verlagen doe je met de hand.", "W akcji „Levels of Success” (Poziomy sukcesu) może nazwać wyniki od 1 do 3, na przykład „Kość maleje”. Samą kość zmniejsza się ręcznie.", "Na ação, “Levels of Success” (Níveis de sucesso) pode dar nome aos resultados de 1 a 3, por exemplo “O dado encolhe”. Diminuir o dado é feito à mão.") }
    ];
  }
  // A formula you kept: one field for each name it uses, so that it can serve another attribute or another game
  const NAMED = /(\$(attribute|skill|tracker)\(\s*)([^,)]+?)(\s*[,)])/g;
  const namesOf = (formula) => { const seen = new Map(); for (const m of formula.matchAll(NAMED)) seen.set(m[2] + ":" + m[3].toLowerCase(), { call: m[2], name: m[3] }); return [...seen].map(([key, x]) => ({ key, ...x })); };
  const rename = (formula, names) => formula.replace(NAMED, (all, before, call, name, after) => before + (names[call + ":" + name.toLowerCase()] ?? name) + after);

  // ---------- Drawing. In shadow roots: neither Alchemy's styles nor A-Translator reach it ----------
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k !== null && k !== "")); return n; };
  const svg = (paths, size) => {
    const holder = document.createElement("div");
    holder.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    return holder.firstChild;
  };
  const SHUT = "<circle cx='12' cy='12' r='10' fill='currentColor' stroke='none'/><path d='M9 9l6 6M15 9l-6 6' stroke='#16181d'/>";
  const CSS = `
    :host{all:initial}
    *{box-sizing:border-box}
    .veil,.pin{font:500 14px/1.5 Nominee,system-ui,sans-serif;color:#fff;color-scheme:dark}
    button,textarea,input{margin:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit}
    button{cursor:pointer}
    button:focus-visible{outline:2px solid #fff;outline-offset:2px}
    [hidden]{display:none!important}
    .pin{position:fixed;display:flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border-radius:8px;background:#b4602a;box-shadow:0 1px 6px rgba(0,0,0,.45);transition:filter .15s}
    .pin:hover{filter:brightness(1.2)}
    .pin::after{content:"";position:absolute;right:-3px;top:-3px;width:10px;height:10px;border-radius:99px;border:2px solid #16181d}
    .pin.good::after{background:#7fc48a}.pin.warn::after{background:#f0c35a}.pin.error::after{background:#ef5a5a}.pin.none::after{display:none}
    .veil{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(10,11,14,.74)}
    .panel{position:relative;display:flex;flex-direction:column;width:600px;max-width:100%;max-height:min(860px,calc(100vh - 44px));border-radius:8px;background:radial-gradient(95% 62% at 50% 0,rgba(180,96,42,.55),rgba(180,96,42,.14) 55%,rgba(16,18,23,0)) #101217;box-shadow:0 0 0 6px #1f2126,0 24px 80px rgba(0,0,0,.6);outline:none}
    /* Frame and close button as on Alchemy's own windows: 6px ring, hairline fading downwards, disc in a round holder */
    .panel::after{content:"";position:absolute;inset:-6px;border:1px solid rgba(255,255,255,.14);border-radius:14px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,rgba(255,255,255,.25));mask-image:linear-gradient(#fff,rgba(255,255,255,.25))}
    .close{position:absolute;top:10px;left:calc(100% + 18px);display:flex;align-items:center;justify-content:center;width:60px;height:60px;padding:6px;border-radius:99px;background:#1a1c21;color:#fff}
    .close::before{content:"";position:absolute;inset:0;border:1px solid rgba(255,255,255,.14);border-radius:99px;pointer-events:none;-webkit-mask-image:linear-gradient(#fff,transparent);mask-image:linear-gradient(#fff,transparent)}
    .close:hover{background:linear-gradient(rgba(255,255,255,.1) 0 0) content-box,#1a1c21}
    .close svg{opacity:.5;transition:opacity .15s}
    .close:is(:hover,:focus-visible) svg{opacity:1}
    @media(max-width:780px){.close{top:8px;left:auto;right:8px;width:44px;height:44px;background:none}.close::before{display:none}}
    header{display:flex;flex:none;flex-direction:column;align-items:center;padding:20px 24px 12px;text-align:center}
    .logo{display:flex;align-items:center;justify-content:center;width:50px;height:50px;border-radius:14px;background:#b4602a}
    h1{margin:10px 0 2px;font:700 20px/1.25 NomineeExtended,Nominee,system-ui,sans-serif}
    h1 small{margin-left:8px;font:500 11px/1 Nominee,system-ui,sans-serif;color:rgba(255,255,255,.45)}
    /* The same gold rule as in A-Translator */
    .rule{display:flex;flex:none;align-items:center;gap:12px;padding:4px 28px 6px;color:#b8935a}.rule::before,.rule::after{content:"";flex:1;height:1px;background:rgba(184,147,90,.5)}
    .modes{display:flex;gap:2px;margin-top:12px;padding:3px;border-radius:99px;background:rgba(36,37,44,.85)}
    .modes button{height:32px;padding:0 20px;border-radius:99px;color:rgba(255,255,255,.72);font-weight:700}
    .modes button:hover{color:#fff}.modes button[aria-current="page"]{background:#fff;color:#8a6c3c}
    main{flex:1;min-height:0;padding:4px 28px 26px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
    /* The text field lies over its own copy, where the faults are underlined */
    .box{display:grid;border:1px solid rgba(255,255,255,.16);border-radius:10px;background:rgba(0,0,0,.38)}
    .box:focus-within{border-color:#8a6c3c}
    .box>*{grid-area:1/1;min-width:0;padding:13px 14px;font:500 15px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:0;white-space:pre-wrap;overflow-wrap:anywhere;tab-size:4}
    .box textarea{display:block;width:100%;min-height:50px;resize:none;overflow:hidden;color:transparent;caret-color:#fff;outline:none}
    .box textarea::placeholder{color:rgba(255,255,255,.5);opacity:1}.box textarea::selection{background:rgba(184,147,90,.4)}
    .copy{pointer-events:none;color:rgba(255,255,255,.86)}
    .k-dice{color:#f5b27e}.k-ref{color:#9fd0ff}.k-mod{color:#e7cf7c}.k-compare{color:#c9b3ff}.k-label{color:rgba(255,255,255,.5)}.k-call,.k-group{color:#9fdcc0}
    .copy .error{text-decoration:underline wavy #ef5a5a 1.5px;text-underline-offset:4px}.copy .warn{text-decoration:underline wavy #f0c35a 1.5px;text-underline-offset:4px}
    .say{margin:16px 0 0;font-size:16px;line-height:1.5}
    .fault{display:flex;gap:10px;margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(239,90,90,.13)}
    .fault.warn{background:rgba(240,195,90,.11)}
    .fault i{flex:none;width:8px;height:8px;margin-top:6px;border-radius:99px;background:#ef5a5a}.fault.warn i{background:#f0c35a}
    .fault code{color:#fff;font-weight:700}
    .right{margin-top:12px;padding:12px 14px;border-radius:10px;background:rgba(127,196,138,.13)}
    code{font:500 13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
    .right code{display:block;margin-top:3px;font-size:15px;color:#b9e6c1}
    .acts{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:14px}
    .btn{height:36px;padding:0 22px;border-radius:99px;background:#fff;color:#8a6c3c;font:900 11px/1 NomineeExtended,Nominee,system-ui,sans-serif;letter-spacing:.4px;text-transform:uppercase;white-space:nowrap}
    .btn:hover{background:#f0e9da}
    .btn.soft{background:rgba(255,255,255,.1);color:#fff}.btn.soft:hover{background:rgba(255,255,255,.18)}
    h2{margin:22px 0 6px;font:700 11px/1.3 NomineeExtended,Nominee,system-ui,sans-serif;letter-spacing:1px;text-transform:uppercase;color:#c4b998}
    dl{display:grid;grid-template-columns:minmax(0,45%) 1fr;margin:0}
    dl>*{margin:0;padding:7px 0;border-top:1px solid rgba(255,255,255,.08)}dl>:is(:first-child,:nth-child(2)){border-top:0}dt{padding-right:16px}
    .row{display:flex;align-items:center;border-radius:10px}
    .row:is(:hover,:focus-within){background:rgba(255,255,255,.07)}
    .row>:first-child{flex:1;min-width:0;padding:9px 12px;text-align:left}.row b{display:block;font-size:14px}.row span{display:block;color:rgba(255,255,255,.62)}
    .row span.f{font:500 12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .rows{margin:0 -12px}
    .link{padding:4px 0;color:#c4b998;font-weight:700}.link:hover{color:#fff}.row .link{flex:none;padding:6px 12px;opacity:0}.row:is(:hover,:focus-within) .link{opacity:1}
    @media(hover:none){.row .link{opacity:1}}
    h2.big{margin:8px 0 2px;font-size:17px;letter-spacing:normal;text-transform:none;color:#fff}
    .fields{display:grid;grid-template-columns:1fr 1fr;gap:14px 18px;margin:14px 0 18px}.fields>.wide{grid-column:1/-1}
    .lab{margin-bottom:6px;color:rgba(255,255,255,.78);font-size:13px}
    .in{display:block;width:100%;height:38px;padding:0 12px;border:1px solid rgba(255,255,255,.16);border-radius:10px;background:rgba(0,0,0,.38);outline:none}.in:focus{border-color:#8a6c3c}
    .in::placeholder{color:rgba(255,255,255,.5);opacity:1}.in[type=number]{appearance:textfield;-moz-appearance:textfield}.in::-webkit-inner-spin-button{appearance:none;margin:0}
    .picks{display:flex;flex-wrap:wrap;gap:6px}
    .picks button{min-height:34px;padding:5px 14px;border-radius:99px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.85);font-weight:700;font-size:13px}
    .picks button:hover{background:rgba(255,255,255,.15)}.picks button[aria-checked="true"]{background:#8a6c3c;color:#fff}
    .picks~.in{margin-top:8px}
    .still{padding:13px 14px;font:500 15px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;border-radius:10px;border:1px solid rgba(184,147,90,.5);background:rgba(0,0,0,.38)}
    .still .error{text-decoration:underline wavy #ef5a5a 1.5px}.still .warn{text-decoration:underline wavy #f0c35a 1.5px}
    /* The formula stays in sight while the settings scroll */
    .foot{flex:none;padding:14px 28px 20px;border-top:1px solid rgba(255,255,255,.08)}.foot .acts{margin-top:12px}.foot .btn{flex:1 1 0}.foot .naming+.btn{flex:none}
    .foot .hint{margin:0}
    .foot .still{max-height:124px;overflow-y:auto}
    .naming{flex:1;min-width:180px}
    /* Alchemy's menus: radius 14, 6px around, lines of 36px that light up */
    .menu{position:fixed;z-index:5;padding:6px;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:linear-gradient(160deg,#24262e,#33291f);box-shadow:0 2px 12px rgba(0,0,0,.5);overflow-y:auto;font:500 13px/1.3 Nominee,system-ui,sans-serif;color:rgba(255,255,255,.66);scrollbar-width:thin}
    .choice{display:flex;align-items:center;min-height:36px;padding:6px 10px;border-radius:8px;cursor:pointer}.choice:is(:hover,.at){background:rgba(255,255,255,.1);color:#fff}
    @media(max-width:480px){.fields{grid-template-columns:1fr}}
    .hint{margin:14px 0 0;color:rgba(255,255,255,.74)}
    .parts{justify-content:center;gap:22px;margin:0 0 20px;padding:0;border-bottom:1px solid rgba(255,255,255,.14);border-radius:0;background:none}.parts button{height:36px;margin-bottom:-1px;padding:0 2px;border-radius:0}.parts button[aria-current="page"]{border-bottom:2px solid #e0a070;background:none;color:#fff}
    @media(max-width:480px){.modes button{padding:0 12px}.parts{gap:14px}.parts button{padding:0}}
    @media(prefers-reduced-motion:reduce){*{transition:none!important}}
  `;
  // Typing in our field must not trigger Alchemy's own shortcuts, nor close the window underneath
  const QUIET = ["keydown", "keyup", "keypress", "beforeinput", "input", "change", "paste", "copy", "cut", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "wheel", "touchstart", "touchend", "contextmenu", "focusin", "focusout"];
  function makeHost(id, z) {
    const host = el("div", { id });
    host.style.cssText = `all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:${z};pointer-events:auto`;
    host.attachShadow({ mode: "open" }).append(el("style", { textContent: CSS }));
    for (const type of QUIET) host.addEventListener(type, (e) => e.stopPropagation());
    document.body.append(host);
    return host;
  }

  // ---------- The formula fields of Alchemy ----------
  const fiberOf = (n) => { const k = Object.keys(n).find((x) => x.startsWith("__reactFiber$")); return k ? n[k] : null; };
  const SAMPLES = ["{{attribute}+{skill}}d6", "1d20+7 (standard dice notation)", "2d6kl1", '[$current]+[$prompt(value, {id: "bonus", name: "Bonus/Penalty Dice"})]', '([$current]+[$prompt(value, {id: "bonus"})])d6'];
  // Alchemy's own greyed example tells them apart. Read in React, as A-Translator may have translated the one on screen
  const isFormula = (n) => SAMPLES.includes(fiberOf(n)?.memoizedProps?.placeholder);
  const namesIn = (list) => (Array.isArray(list) ? [...new Set(list.map((x) => x && x.name).filter((x) => typeof x === "string" && x.trim()))] : []);
  // The character being edited, when the editor has one. A list that is empty is left out: nothing is judged on it
  function namesAround(field) {
    const names = {};
    for (let f = fiberOf(field), n = 0; f && n < 400; f = f.return, n++) {
      const p = f.memoizedProps, c = p && (p.value && typeof p.value === "object" && p.value.character || p.character);
      if (!c || typeof c !== "object" || !Array.isArray(c.abilityScores)) continue;
      const a = namesIn(c.abilityScores), s = namesIn(c.skills), t = [...namesIn(c.trackers), ...(Array.isArray(c.trackers) ? c.trackers.map((x) => x && x.category).filter((x) => typeof x === "string" && x) : [])];
      if (a.length) names.attributes = a;
      if (s.length) names.skills = s;
      if (t.length) names.trackers = t;
      break;
    }
    return names;
  }
  const levelOf = (r) => (r.empty ? "none" : r.problems.some((p) => p.level === "error") ? "error" : r.problems.length ? "warn" : "good");

  // ---------- The small anvil at the end of each formula field ----------
  let pins = null; const shown = new Map();
  function place(field, pin) {
    const b = field.getBoundingClientRect(), x = b.right - 32, y = b.top + Math.min(b.height, 48) / 2 - 13;
    const over = document.elementFromPoint(Math.max(0, b.left + 6), b.top + b.height / 2);
    pin.hidden = !b.width || b.bottom < 0 || b.top > innerHeight || !!host || !(over && (over === field || field.contains(over) || over.contains(field)));
    pin.style.left = `${x}px`; pin.style.top = `${y}px`;
  }
  function follow() { // only runs while there is a formula field on screen
    for (const [field, pin] of shown) if (field.isConnected) place(field, pin);
    if (shown.size) requestAnimationFrame(follow);
  }
  function look() {
    for (const [field, pin] of shown) if (!field.isConnected || !isFormula(field)) { pin.remove(); shown.delete(field); }
    const idle = !shown.size;
    for (const field of document.querySelectorAll("input[placeholder],textarea[placeholder]")) {
      if (!isFormula(field)) continue;
      let pin = shown.get(field);
      if (!pin) {
        pins ||= makeHost("a-smith-pins", 2147482000);
        pin = el("button", { type: "button" }, svg(ANVIL, 16));
        pin.setAttribute("aria-label", T("Lire cette formule avec A-Smith", "Read this formula with A-Smith", "Leer esta fórmula con A-Smith", "Deze formule lezen met A-Smith", "Odczytaj tę formułę w A-Smith", "Ler esta fórmula com o A-Smith"));
        pin.addEventListener("click", () => openSmith(field.value, namesAround(field), field.value.trim() ? "read" : "recipes", field));
        pins.shadowRoot.append(pin); shown.set(field, pin);
      }
      if (pin.said === field.value) continue;
      pin.said = field.value;
      const r = readFormula(field.value, namesAround(field), LANG), level = levelOf(r);
      pin.className = `pin ${level}`;
      pin.title = { none: T("Ouvrir A-Smith", "Open A-Smith", "Abrir A-Smith", "A-Smith openen", "Otwórz A-Smith", "Abrir o A-Smith"), good: r.sentence, warn: r.problems[0]?.say, error: r.problems.find((p) => p.level === "error")?.say }[level];
    }
    if (idle && shown.size) follow();
  }
  setInterval(look, 500);

  // ---------- The window ----------
  let host = null, before = null;
  function closeSmith() { if (!host) return; closeMenu(); host.remove(); host = null; before?.focus?.(); before = null; }
  // Writes in Alchemy's field as typing would: Alchemy hears of it, and Cmd+Z or Ctrl+Z brings back what was there. Nothing is saved
  function insert(field, text, names) {
    closeSmith();
    field.focus(); field.select();
    try { document.execCommand("insertText", false, text); } catch (_) {}
    if (field.value !== text) {
      Object.getOwnPropertyDescriptor(field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set.call(field, text);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (field.value !== text) openSmith(text, names, "read"); // it did not take: the formula is not lost, it can be copied
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {}
    const area = el("textarea", { value: text }); area.style.cssText = "position:fixed;opacity:0"; host.shadowRoot.append(area); area.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} area.remove(); return ok;
  }
  // The formula in colours, its faults underlined
  function paint(text, r) {
    const cuts = [...new Set([0, text.length, ...[...r.pieces, ...r.problems].flatMap((p) => [p.from, Math.max(p.to, Math.min(text.length, p.from + 1))])])].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
    const out = [];
    for (let n = 0; n < cuts.length - 1; n++) {
      const a = cuts[n], b = cuts[n + 1], inside = r.pieces.filter((p) => p.from <= a && p.to >= b).sort((x, y) => x.to - x.from - (y.to - y.from))[0];
      const bad = r.problems.filter((p) => p.from <= a && Math.max(p.to, p.from + 1) >= b), level = bad.some((p) => p.level === "error") ? "error" : bad.length ? "warn" : "";
      out.push(el("span", { className: [inside ? `k-${inside.kind}` : "", level].join(" ").trim(), textContent: text.slice(a, b) }));
    }
    return out;
  }
  // ---------- The formulas you keep: { v, mine: [{ id, name, formula }] }, in this browser only ----------
  const KEY = "__a_smith__";
  const mine = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v?.mine) ? v.mine.filter((x) => x && typeof x.name === "string" && typeof x.formula === "string") : []; } catch (_) { return []; } };
  const keep = (list) => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, mine: list })); return true; } catch (_) { return false; } };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- A text field with the names of the sheet, in a list drawn like Alchemy's menus ----------
  const flat = (x) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  let menu = null;
  function closeMenu() { if (!menu) return; menu.box.remove(); menu.field.setAttribute("aria-expanded", "false"); menu.field.removeAttribute("aria-activedescendant"); menu = null; }
  function suggest(field, items) {
    const pick = (x) => { closeMenu(); field.value = x; field.dispatchEvent(new Event("input")); closeMenu(); };
    const open = () => {
      closeMenu();
      const typed = flat(field.value.trim()), all = items(), exact = all.some((x) => flat(x) === typed), list = exact ? all.filter((x) => flat(x) !== typed) : all.filter((x) => flat(x).includes(typed));
      if (!list.length) return;
      const box = el("div", { className: "menu", id: "menu" }, ...list.map((x, n) => { const c = el("div", { className: "choice", id: "menu-" + n, textContent: x }); c.setAttribute("role", "option"); c.addEventListener("click", () => pick(x)); return c; }));
      box.setAttribute("role", "listbox"); box.addEventListener("mousedown", (e) => e.preventDefault());
      const b = field.getBoundingClientRect(), below = innerHeight - b.bottom - 14, up = below < 160 && b.top > below;
      box.style.cssText = `left:${b.left}px;width:${b.width}px;max-height:${Math.min(260, up ? b.top - 14 : below)}px;${up ? `bottom:${innerHeight - b.top + 6}px` : `top:${b.bottom + 6}px`}`;
      menu = { box, field, at: -1, list }; field.getRootNode().append(box); field.setAttribute("aria-expanded", "true"); field.setAttribute("aria-controls", "menu");
    };
    field.autocomplete = "off"; field.setAttribute("role", "combobox"); field.setAttribute("aria-expanded", "false");
    field.addEventListener("input", open); field.addEventListener("click", open); field.addEventListener("blur", closeMenu);
    field.addEventListener("keydown", (e) => {
      const here = menu?.field === field, step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); if (!here) return open(); const all = menu.box.children; all[menu.at]?.classList.remove("at"); menu.at = menu.at < 0 && step < 0 ? all.length - 1 : (menu.at + step + all.length) % all.length; all[menu.at].classList.add("at"); all[menu.at].scrollIntoView({ block: "nearest" }); field.setAttribute("aria-activedescendant", "menu-" + menu.at); }
      else if (here && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(); }
      else if (here && e.key === "Enter" && menu.at >= 0) { e.preventDefault(); pick(menu.list[menu.at]); }
    });
  }

  const button = (text, className, run) => { const b = el("button", { type: "button", className, textContent: text }); b.addEventListener("click", () => run(b)); return b; };
  const copyButton = (soft, text) => { const label = soft ? T("Copier", "Copy", "Copiar", "Kopiëren", "Kopiuj", "Copiar") : T("Copier la formule", "Copy the formula", "Copiar la fórmula", "Formule kopiëren", "Kopiuj formułę", "Copiar a fórmula"); return button(label, soft ? "btn soft" : "btn", async (b) => { b.textContent = (await copyText(text())) ? T("Copiée", "Copied", "Copiada", "Gekopieerd", "Skopiowano", "Copiada") : T("Copie impossible", "Copy failed", "No se pudo copiar", "Kopiëren mislukt", "Nie udało się skopiować", "Não foi possível copiar"); setTimeout(() => { b.textContent = label; }, 1600); }); };
  // "Keep": asks for a name in place of the buttons
  function keepButton(text, suggested) {
    return button(T("Garder", "Keep", "Guardar", "Bewaren", "Zachowaj", "Guardar"), "btn soft", (b) => {
      const acts = b.parentNode, buttons = [...acts.children], back = () => acts.replaceChildren(...buttons);
      const field = el("input", { className: "in naming", value: suggested(), placeholder: T("Nom de la formule", "Name of the formula", "Nombre de la fórmula", "Naam van de formule", "Nazwa formuły", "Nome da fórmula") }); field.setAttribute("aria-label", T("Nom de la formule", "Name of the formula", "Nombre de la fórmula", "Naam van de formule", "Nazwa formuły", "Nome da fórmula"));
      const save = () => { const name = field.value.trim(); if (!name) return field.focus(); const ok = keep([...mine(), { id: newId(), name, formula: text() }]); back(); b.textContent = ok ? T("Gardée", "Kept", "Guardada", "Bewaard", "Zachowano", "Guardada") : T("Mémoire pleine", "Storage full", "Memoria llena", "Opslag vol", "Pamięć jest pełna", "Memória cheia"); setTimeout(() => { b.textContent = T("Garder", "Keep", "Guardar", "Bewaren", "Zachowaj", "Guardar"); }, 1600); b.focus(); };
      field.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); back(); b.focus(); } });
      acts.replaceChildren(field, button(T("Garder", "Keep", "Guardar", "Bewaren", "Zachowaj", "Guardar"), "btn", save), button(T("Annuler", "Cancel", "Cancelar", "Annuleren", "Anuluj", "Cancelar"), "link", () => { back(); b.focus(); }));
      field.focus(); field.select();
    });
  }
  const faultsOf = (value, r) => r.problems.filter((p, n) => !r.problems.slice(0, n).some((x) => x.say === p.say && value.slice(x.from, x.to) === value.slice(p.from, p.to))).map((p) => { const at = value.slice(p.from, p.to).trim(), part = at && at.length < value.trim().length; return el("div", { className: `fault ${p.level}` }, el("i"), el("div", {}, part ? el("code", { textContent: at }) : "", part ? el("br") : "", p.say)); });

  // mode: one of the PAGES below. target: the field of Alchemy it was opened from, if any
  function openSmith(text = "", names = {}, mode = "read", target = null) {
    closeSmith();
    before = document.activeElement;
    host = makeHost("a-smith", 2147483100);
    const page = el("main"), foot = el("div", { className: "foot", hidden: true }), tabs = [
      ["recipes", T("Recettes", "Recipes", "Recetas", "Recepten", "Przepisy", "Receitas")], ["read", T("Lire", "Read", "Leer", "Lezen", "Czytaj", "Ler")],
    ].map(([id, label]) => { const b = button(label, "", () => go(id)); b.dataset.mode = id; return b; });
    const shut = el("button", { type: "button", className: "close" }, svg(SHUT, 48)); shut.setAttribute("aria-label", T("Fermer", "Close", "Cerrar", "Sluiten", "Zamknij", "Fechar")); shut.addEventListener("click", closeSmith);
    const panel = el("div", { className: "panel", tabIndex: -1 },
      el("header", {}, el("div", { className: "logo" }, svg(ANVIL, 30)), el("h1", { textContent: "A-Smith" }, el("small", { textContent: VERSION })), el("nav", { className: "modes" }, ...tabs)), el("div", { className: "rule" }, svg(ANVIL, 14)), page, foot, shut);
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "A-Smith");
    const veil = el("div", { className: "veil" }, panel);
    veil.addEventListener("mousedown", (e) => { if (e.target === veil) closeSmith(); });
    veil.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); closeSmith(); }
      if (e.key === "Tab") { const all = [...panel.querySelectorAll("button,textarea,input")].filter((x) => x.getClientRects().length), now = host.shadowRoot.activeElement, last = e.shiftKey ? all[0] : all[all.length - 1]; if (now === last || now === panel) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); } }
    });
    page.addEventListener("scroll", closeMenu);
    function show(where, ...content) { closeMenu(); for (const b of tabs) b.dataset.mode === where ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); page.replaceChildren(...content); foot.hidden = true; page.scrollTop = 0; }
    const open = () => !!target && target.isConnected && isFormula(target);
    const insertButton = (get) => { const b = button(target.value.trim() ? T("Remplacer dans le champ", "Replace in the field", "Reemplazar en el campo", "Vervangen in het veld", "Zastąp w polu", "Substituir no campo") : T("Insérer dans le champ", "Insert in the field", "Insertar en el campo", "Invoegen in het veld", "Wstaw do pola", "Inserir no campo"), "btn", () => { if (open()) insert(target, get(), names); else b.textContent = T("Ce champ est fermé", "This field is closed", "Este campo está cerrado", "Dit veld is gesloten", "To pole jest zamknięte", "Este campo está fechado"); }); b.title = T("Cmd+Z ou Ctrl+Z dans le champ pour revenir en arrière", "Cmd+Z or Ctrl+Z in the field to go back", "Cmd+Z o Ctrl+Z en el campo para volver atrás", "Cmd+Z of Ctrl+Z in het veld om terug te gaan", "Cmd+Z lub Ctrl+Z w polu, aby cofnąć", "Cmd+Z ou Ctrl+Z no campo para voltar atrás"); return b; };
    const PAGES = {
      read, recipes,
    }, go = (where) => PAGES[where]();

    // ----- Read -----
    function read() {
      const copy = el("div", { className: "copy" }), field = el("textarea", { value: text, rows: 1, spellcheck: false, placeholder: T("2d20kh1+[$attribute(force)]", "2d20kh1+[$attribute(strength)]", "2d20kh1+[$attribute(fuerza)]", "2d20kh1+[$attribute(kracht)]", "2d20kh1+[$attribute(siła)]", "2d20kh1+[$attribute(força)]") }), answer = el("div");
      copy.setAttribute("aria-hidden", "true"); field.setAttribute("aria-label", T("Votre formule", "Your formula", "Su fórmula", "Je formule", "Twoja formuła", "Sua fórmula")); field.setAttribute("autocapitalize", "off"); field.setAttribute("autocomplete", "off");
      answer.setAttribute("aria-live", "polite");
      const write = (value) => { field.value = value; draw(); field.focus(); };
      function draw() {
        const value = text = field.value.replace(/\n/g, " "), r = readFormula(value, names, LANG);
        copy.replaceChildren(...paint(value, r), "\u200b");
        if (r.empty) {
          answer.replaceChildren(el("p", { className: "hint", textContent: T("Collez ou écrivez une formule : A-Smith vous dit ce qu’elle fait, et ce qui cloche. Rien n’est modifié dans Alchemy sans votre clic. Dans une action, la petite enclume au bout du champ de formule ouvre cette fenêtre.", "Paste or write a formula: A-Smith tells you what it does, and what is wrong. Nothing is changed in Alchemy without your click. In an action, the small anvil at the end of the formula field opens this window.", "Pegue o escriba una fórmula: A-Smith le dice qué hace y qué falla. Nada cambia en Alchemy sin su clic. En una acción, el pequeño yunque al final del campo de fórmula abre esta ventana.", "Plak of schrijf een formule: A-Smith vertelt wat ze doet en wat er niet klopt. Er verandert niets in Alchemy zonder jouw klik. In een actie opent het kleine aambeeld aan het einde van het formuleveld dit venster.", "Wklej lub wpisz formułę: A-Smith powie, co ona robi i co jest nie tak. Bez twojego kliknięcia nic się w Alchemy nie zmienia. W akcji to okno otwiera małe kowadło na końcu pola formuły.", "Cole ou escreva uma fórmula: o A-Smith diz o que ela faz e o que está errado. Nada muda no Alchemy sem o seu clique. Em uma ação, a pequena bigorna no fim do campo de fórmula abre esta janela.") }), el("div", { className: "acts" }, button(T("Partir d’une recette", "Start from a recipe", "Partir de una receta", "Met een recept beginnen", "Zacznij od przepisu", "Partir de uma receita"), "btn soft", () => go("recipes"))));
          return;
        }
        const errors = r.problems.some((p) => p.level === "error"), mended = mendFormula(value, names, LANG), better = mended !== value, after = readFormula(mended, names, LANG);
        const rows = r.pieces.filter((p, n) => p.kind !== "sign" && !r.pieces.slice(0, n).some((x) => x.kind === p.kind && value.slice(x.from, x.to) === value.slice(p.from, p.to)));
        const unknown = !names.attributes && !names.skills && !names.trackers && /\[/.test(value);
        answer.replaceChildren(
          ...(errors ? [] : [el("p", { className: "say", textContent: r.sentence })]),
          ...faultsOf(value, r),
          ...(better ? [el("div", { className: "right" }, T("Ce qu’il faudrait écrire", "What to write instead", "Lo que habría que escribir", "Wat er zou moeten staan", "Jak to zapisać", "O que escrever no lugar"), el("code", { textContent: mended }), el("div", { textContent: after.problems.some((p) => p.level === "error") ? T("Il restera un point à régler vous-même.", "One thing will still be yours to settle.", "Quedará un punto por resolver a mano.", "Eén punt moet je daarna zelf nog oplossen.", "Jedną rzecz trzeba będzie poprawić samodzielnie.", "Ainda restará um ponto para você resolver.") : after.sentence }))] : []),
          el("div", { className: "acts" }, better ? button(T("Corriger", "Fix it", "Corregir", "Verbeteren", "Popraw", "Corrigir"), "btn", () => write(mended)) : "", !better && !errors && open() && target.value.trim() !== value.trim() ? insertButton(() => field.value.trim()) : "", copyButton(better || open(), () => field.value), errors ? "" : keepButton(() => value.trim(), () => "")),
          ...(rows.length ? [el("h2", { textContent: T("Morceau par morceau", "Piece by piece", "Parte por parte", "Stuk voor stuk", "Fragment po fragmencie", "Parte por parte") }), el("dl", {}, ...rows.flatMap((p) => [el("dt", {}, el("code", { className: `k-${p.kind}`, textContent: value.slice(p.from, p.to) })), el("dd", { textContent: p.say.charAt(0).toUpperCase() + p.say.slice(1) })]))] : []),
          ...(unknown ? [el("p", { className: "hint", textContent: T("Les noms entre parenthèses ne sont pas vérifiés ici : pour cela, ouvrez A-Smith depuis l’action d’un personnage.", "The names in brackets are not checked here: for that, open A-Smith from the action of a character.", "Los nombres entre paréntesis no se comprueban aquí: para eso, abra A-Smith desde la acción de un personaje.", "De namen tussen haakjes worden hier niet gecontroleerd: open A-Smith daarvoor vanuit de actie van een personage.", "Nazwy w nawiasach nie są tu sprawdzane: w tym celu otwórz A-Smith z akcji postaci.", "Os nomes entre parênteses não são verificados aqui: para isso, abra o A-Smith a partir da ação de um personagem.") })] : [])
        );
      }
      field.addEventListener("input", draw);
      field.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
      show("read", el("div", { className: "box" }, copy, field), answer);
      draw();
      requestAnimationFrame(() => { field.focus(); field.setSelectionRange(field.value.length, field.value.length); });
    }

    // ----- Recipes: the list, then one of them -----
    let family = "test"; // the sub-tab shown
    function recipes() {
      const line = (name, about, code, run, more) => { const b = el("button", { type: "button" }, el("b", { textContent: name }), el("span", { className: code ? "f" : "", textContent: about })); b.addEventListener("click", run); return el("div", { className: "row" }, b, more || ""); };
      const own = mine(), tabs = [["test", T("Un jet", "One roll", "Una tirada", "Eén worp", "Jeden rzut", "Uma rolagem")], ["several", T("Plusieurs dés", "Several dice", "Varios dados", "Meerdere dobbelstenen", "Kilka kości", "Vários dados")], ["more", T("Tables et usure", "Tables and usage", "Tablas y desgaste", "Tabellen en gebruik", "Tabele i zużycie", "Tabelas e uso")], ...(own.length ? [["own", T("Mes formules", "My formulas", "Mis fórmulas", "Mijn formules", "Moje formuły", "Minhas fórmulas")]] : [])];
      if (!tabs.some(([k]) => k === family)) family = "test";
      const parts = el("div", { className: "modes parts" }, ...tabs.map(([k, name]) => { const b = button(name, "", () => { family = k; recipes(); page.querySelector(`[data-part="${k}"]`).focus({ preventScroll: true }); }); b.dataset.part = k; if (k === family) b.setAttribute("aria-current", "page"); return b; }));
      show("recipes", parts,
        el("div", { className: "rows" }, ...(family === "own" ? own.map((x) => line(x.name, x.formula, true, () => one(ownRecipe(x)), button(T("Supprimer", "Delete", "Eliminar", "Verwijderen", "Usuń", "Apagar"), "link", (b) => {
          if (!b.sure) { b.sure = true; b.textContent = T("Supprimer pour de bon ?", "Delete for good?", "¿Eliminar del todo?", "Echt verwijderen?", "Usunąć na dobre?", "Apagar de vez?"); b.addEventListener("blur", () => { b.sure = false; b.textContent = T("Supprimer", "Delete", "Eliminar", "Verwijderen", "Usuń", "Apagar"); }, { once: true }); return; }
          keep(mine().filter((y) => y.id !== x.id)); recipes();
        }))) : makeRecipes(T).filter((x) => x.family === family).map((x) => line(x.name, x.about, false, () => one(x))))),
        family === "own" ? "" : el("p", { className: "hint", textContent: T(`Essayées dans Alchemy ${TRIED}. Vos propres formules se gardent avec le bouton « Garder ».`, `Tried in Alchemy ${TRIED}. Your own formulas are kept with the “Keep” button.`, `Probadas en Alchemy ${TRIED}. Sus propias fórmulas se guardan con el botón «Guardar».`, `Geprobeerd in Alchemy ${TRIED}. Je eigen formules bewaar je met de knop “Bewaren”.`, `Sprawdzone w Alchemy ${TRIED}. Własne formuły zachowasz przyciskiem „Zachowaj”.`, `Testadas no Alchemy ${TRIED}. Suas próprias fórmulas são guardadas com o botão “Guardar”.`) }));
      panel.focus();
    }
    const KIND = { attribute: T("Caractéristique", "Attribute", "Atributo", "Attribuut", "Atrybut", "Atributo"), skill: T("Compétence", "Skill", "Habilidad", "Vaardigheid", "Umiejętność", "Habilidade"), tracker: T("Tracker", "Tracker", "Tracker", "Tracker", "Tracker", "Marcador") };
    const ownRecipe = (x) => { const used = namesOf(x.formula); return { name: x.name, own: true, about: used.length ? T("Changez un nom pour l’adapter à une autre fiche", "Change a name to fit another sheet", "Cambie un nombre para adaptarla a otra ficha", "Verander een naam om ze aan een ander blad aan te passen", "Zmień nazwę, aby dopasować formułę do innej karty", "Mude um nome para adaptá-la a outra ficha") : "", fields: used.map((n) => ({ key: n.key, type: n.call, label: KIND[n.call], value: n.name })), write: (v) => rename(x.formula, v) }; };
    function one(recipe) {
      const v = Object.fromEntries(recipe.fields.map((f) => [f.key, f.type === "stat" ? { ...f.value, name: (f.value.from === "skill" && names.skills?.[0]) || names.attributes?.[0] || T("force", "strength", "fuerza", "kracht", "siła", "força") } : f.value]));
      const known = { attribute: () => names.attributes || [], skill: () => names.skills || [], tracker: () => names.trackers || [] };
      const info = el("div"), code = el("div", { className: "still" }), shown = []; code.setAttribute("aria-live", "polite");
      let formula = "";
      function input(value, label, set, list) { const n = el("input", { className: "in", value, spellcheck: false }); n.setAttribute("aria-label", label); if (list) suggest(n, list); n.addEventListener("input", () => { set(n.value.trim()); draw(); }); return n; }
      function picks(options, value, label, set) {
        const box = el("div", { className: "picks" }); box.setAttribute("role", "radiogroup"); box.setAttribute("aria-label", label);
        box.append(...options.map(([id, name]) => { const b = button(name, "", () => { for (const x of box.children) x.setAttribute("aria-checked", String(x === b)); set(id); draw(); }); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(id === value)); return b; }));
        return box;
      }
      const amount = (value, f, set) => { const n = el("input", { className: "in", type: "number", inputMode: "numeric", value, min: f.min, max: f.max }); n.setAttribute("aria-label", f.label); n.addEventListener("input", () => { const x = Math.round(Number(n.value)); if (n.value !== "" && x >= f.min && x <= f.max) { set(x); draw(); } }); n.addEventListener("blur", () => { const x = Math.round(Number(n.value)); n.value = n.value === "" || !Number.isFinite(x) ? f.now() : Math.max(f.min, Math.min(f.max, x)); set(Number(n.value)); draw(); }); return n; };
      function control(f) {
        if (f.type === "number") return [amount(v[f.key], { ...f, now: () => v[f.key] }, (x) => { v[f.key] = x; })];
        if (f.type === "choice") return [picks(f.options, v[f.key], f.label, (x) => { v[f.key] = x; })];
        if (f.type !== "stat") return [input(v[f.key], f.label, (x) => { v[f.key] = x; }, known[f.type])];
        const s = v[f.key], NAMES = { attribute: KIND.attribute, skill: KIND.skill, current: T("Celui qu’on clique", "The one clicked", "El que se pulsa", "Waarop wordt geklikt", "To, co kliknięto", "O que for clicado"), number: T("Nombre", "Number", "Número", "Getal", "Liczba", "Número"), none: T("Aucun", "None", "Ninguno", "Geen", "Brak", "Nenhum"), asked: T("Demandé au joueur", "Asked", "Preguntado al jugador", "Gevraagd aan de speler", "Podaje gracz", "Perguntado ao jogador") };
        const name = input(s.name, f.label, (x) => { s.name = x; }, () => (known[s.from] ? known[s.from]() : [])), count = amount(s.number, { label: f.label, min: 1, max: 99, now: () => s.number }, (x) => { s.number = x; });
        const fit = () => { name.hidden = !known[s.from]; count.hidden = s.from !== "number"; };
        fit();
        return [picks(f.from.map((x) => [x, NAMES[x]]), s.from, f.label, (x) => {
          // A name of the other family makes no sense: start from one of the sheet
          const was = s.from; s.from = x; fit();
          if (known[x] && known[x]().length && x !== was && !known[x]().some((y) => flat(y) === flat(s.name))) name.value = s.name = known[x]()[0];
        }), name, count];
      }
      const fields = el("div", { className: "fields" }, ...recipe.fields.map((f) => { const n = el("div", { className: /stat|choice/.test(f.type) ? "wide" : "" }, el("div", { className: "lab", textContent: f.label }), ...control(f)); shown.push([f, n]); return n; }));
      function draw() {
        for (const [f, n] of shown) n.hidden = !!f.when && !f.when(v);
        const next = recipe.write(v);
        if (next === formula) return;
        formula = next;
        const r = readFormula(formula, names, LANG), note = recipe.note?.(v);
        code.replaceChildren(...paint(formula, r));
        info.replaceChildren(...(r.problems.some((p) => p.level === "error") ? [] : [el("p", { className: "say", textContent: r.sentence })]), ...faultsOf(formula, r), ...(note ? [el("p", { className: "hint", textContent: note })] : []));
      }
      show("recipes", button(T("‹ Toutes les recettes", "‹ All the recipes", "‹ Todas las recetas", "‹ Alle recepten", "‹ Wszystkie przepisy", "‹ Todas as receitas"), "link", recipes), el("h2", { className: "big", textContent: recipe.name }), recipe.about ? el("div", { className: "lab", textContent: recipe.about }) : "", fields, info);
      foot.hidden = false;
      foot.replaceChildren(code, el("div", { className: "acts" }, open() ? insertButton(() => formula) : "", copyButton(open(), () => formula), keepButton(() => formula, () => recipe.name)));
      draw();
      panel.focus();
    }
    host.shadowRoot.append(veil);
    go(mode);
  }
  myApps.update("a-smith", { open: () => openSmith("", {}, "recipes") });
})();
