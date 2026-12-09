// STEP 16: auto-update from GitHub Releases (installed app only).
// Checks 15s after start, then every 6 hours. Downloads in the background.
// The update installs when she quits the pet, or at once via right-click, "Restart to update".
const { app } = require('electron');
const ctx = require('../core/ctx');

const FIRST_CHECK_MS = 15 * 1000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

module.exports = async function step16_checkForUpdates() {
  if (!app.isPackaged) return; // npm start has nothing to update

  const { autoUpdater } = require('electron-updater'); // loaded only when needed
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => console.log('[update] found', info.version));
  autoUpdater.on('update-downloaded', (info) => {
    ctx.updateReady = info.version;
    ctx.emit({ text: `New version ${info.version} is ready! Right-click me, then "Restart to update".`, silent: true });
  });
  autoUpdater.on('error', (e) => console.error('[update] error:', e && e.message));

  ctx.installUpdate = () => autoUpdater.quitAndInstall(true, true); // silent install, then relaunch

  const check = () => autoUpdater.checkForUpdates().catch((e) => console.error('[update] check failed:', e.message));
  ctx.timers.push(setTimeout(check, FIRST_CHECK_MS));
  ctx.timers.push(setInterval(check, CHECK_EVERY_MS));
};
