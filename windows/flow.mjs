// What the launcher does, step by step, like macos/run.sh. Everything that touches Windows is received (system.mjs), so that
// the tests can replace it.
export async function launch({ system, inject, message, alert, ask, notify, log = () => {}, engineOk = () => {},
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), grace = 20, maxRelaunches = 3 }) {
  let exe = await system.findAlchemy();
  if (!exe && await ask(message("notFound"), message("cancel"), "OK")) exe = await system.chooseAlchemy();
  if (!exe) { log("Alchemy not found"); engineOk(); return 1; }
  log("Alchemy: " + exe);

  const close = async () => {
    if (await system.quit()) return true;
    log("Alchemy did not close");
    await alert(message("notClosed"));
    return false;
  };
  // An app that already runs ignores startup options: it has to be restarted.
  if (await system.isRunning()) {
    if (!(await ask(message("openedWithout"), message("cancel"), message("closeReopen")))) { log("cancelled"); engineOk(); return 0; }
    if (!(await close())) { engineOk(); return 1; }
  }

  for (let relaunches = 0; ; relaunches++) {
    const port = 20000 + Math.floor(Math.random() * 20000); // local (127.0.0.1) debugging port, only while Alchemy runs
    log("port " + port);
    try { await system.start(exe, port); } catch (e) { log("start: " + e.message); await alert(message("cannotOpen")); return 1; }
    log(`injector ended (code ${await inject(port)})`);

    // After an update Alchemy restarts on its own a few seconds later. A normal close leaves processes that take a moment to
    // disappear, so it must be seen three times in a row.
    let seen = 0;
    for (let i = 0; seen < 3 && (i < grace || seen); i++) {
      seen = await system.runsWithoutApps() ? seen + 1 : 0;
      if (seen < 3) await sleep(1000);
    }
    if (seen < 3) return 0;
    if (relaunches >= maxRelaunches) { log("too many relaunches"); await notify(message("keepsRestarting")); return 0; }
    // Ask first: an unsent message would be lost.
    if (!(await ask(message("restarted"), message("notNow"), message("reopen")))) { log("relaunch refused"); return 0; }
    log("relaunch " + (relaunches + 1));
    if (!(await close())) return 1;
  }
}
