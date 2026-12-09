// STEP 12: tray icon + menu
const { Tray, Menu, nativeImage } = require('electron');
const ctx = require('../core/ctx');
const { openSettings } = require('../core/helpers');

module.exports = async function step12_createTray() {
  ctx.tray = new Tray(nativeImage.createFromPath(ctx.ICON).resize({ width: 16, height: 16 }));
  ctx.tray.setToolTip('Babys Breath');
  ctx.tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Settings', click: openSettings },
    { label: 'Check for news now', click: () => { ctx.pollNow && ctx.pollNow(); } },
    { type: 'separator' },
    { label: 'Quit', click: () => require('electron').app.quit() },
  ]));
  ctx.tray.on('click', openSettings);
};
