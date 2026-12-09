// STEP 15: first-run welcome: open settings, pet says hi, start with Windows
const ctx = require('../core/ctx');
const { setStartup, openSettings, saveConfig } = require('../core/helpers');

module.exports = async function step15_firstRunWelcome() {
  if (!ctx.firstRun) return;
  setStartup(true); // she can turn this off in Settings
  openSettings();
  ctx.emit({ text: 'Hi! Pick your anime in the window and I will watch them for you.', silent: true });
  ctx.config.firstRunDone = true;
  saveConfig();
};
