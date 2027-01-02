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
