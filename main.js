/**
 * ORCHESTRATOR
 * This file does no real work. It only runs each step module, in order.
 * Each step lives in steps/, takes nothing in, and talks through the shared ctx (core/ctx.js).
 */
const { app } = require('electron');
const ctx = require('./core/ctx');
const { openSettings } = require('./core/helpers');

const STEPS = [
  require('./steps/step01_loadConfig'),
  require('./steps/step02_createPetWindow'),
  require('./steps/step03_loadSkin'),
  require('./steps/step04_wireInteraction'),
  require('./steps/step05_startBrain'),
  require('./steps/step06_startWalkLoop'),
  require('./steps/step07_startGravity'),
  require('./steps/step08_buildReactionQueue'),
  require('./steps/step09_hideControl'),
  require('./steps/step10_resolveWatchlist'),
  require('./steps/step11_pollAnime'),
  require('./steps/step12_pollNews'),
  require('./steps/step13_wireSettings'),
  require('./steps/step14_createTray'),
  require('./steps/step15_firstRunWelcome'),
  require('./steps/step16_checkForUpdates'),
];

async function main() {
  for (const step of STEPS) {
    console.log('[orchestrator] ->', step.name);
    try { await step(); }
    catch (e) { console.error(`[orchestrator] ${step.name} FAILED:`, e); } // one bad step does not stop the rest
  }
  console.log('[orchestrator] all steps done');
}

// only one pet at a time
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', openSettings);
  app.on('window-all-closed', (e) => e.preventDefault()); // stay alive in tray
  app.on('before-quit', () => ctx.timers.concat(ctx.airingTimers).forEach((t) => { clearTimeout(t); clearInterval(t); }));
  app.whenReady().then(main);
}
