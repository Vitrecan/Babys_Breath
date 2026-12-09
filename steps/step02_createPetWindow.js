// STEP 2: transparent, always-on-top, click-through pet window
const { BrowserWindow, screen } = require('electron');
const path = require('path');
const ctx = require('../core/ctx');

module.exports = async function step02_createPetWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  ctx.win = new BrowserWindow({
    width: ctx.WIN_W, height: ctx.WIN_H,
    x: workArea.x + 100, y: workArea.y + workArea.height - ctx.WIN_H,
    frame: false, transparent: true, alwaysOnTop: true,
    skipTaskbar: true, hasShadow: false, resizable: false, icon: ctx.ICON,
    webPreferences: { preload: path.join(ctx.ROOT, 'preload.js'), contextIsolation: true },
  });
  ctx.win.setAlwaysOnTop(true, 'screen-saver');
  ctx.win.setIgnoreMouseEvents(true, { forward: true });
  await ctx.win.loadFile(path.join(ctx.ROOT, 'renderer', 'pet.html'));
};
