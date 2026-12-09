// STEP 4: pet mouse interaction: click-through, drag, click, right-click menu, mute title
const { app, Menu, screen, ipcMain, shell } = require('electron');
const ctx = require('../core/ctx');
const { setState, saveConfig, pick, openSettings } = require('../core/helpers');

module.exports = async function step04_wireInteraction() {
  ipcMain.on('pet:hover', (_, over) => {
    if (!ctx.win) return;
    if (over) ctx.win.setIgnoreMouseEvents(false);
    else if (!ctx.brain.dragging) ctx.win.setIgnoreMouseEvents(true, { forward: true });
  });

  ipcMain.on('pet:dragStart', () => {
    const c = screen.getCursorScreenPoint(), [x, y] = ctx.win.getPosition();
    ctx.brain.dragging = true;
    ctx.brain.falling = false;
    ctx.brain.dragOffset = { x: c.x - x, y: c.y - y };
    setState('dragged');
  });
  ipcMain.on('pet:dragMove', () => {
    if (!ctx.brain.dragging) return;
    const c = screen.getCursorScreenPoint(), o = ctx.brain.dragOffset;
    ctx.win.setPosition(c.x - o.x, c.y - o.y);
  });
  ipcMain.on('pet:dragEnd', () => { ctx.brain.dragging = false; setState('idle'); });

  ipcMain.on('pet:openUrl', (_, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });

  // click on pet body: repeat last news, or say something nice
  ipcMain.on('pet:click', () => {
    if (!ctx.config.watched.length)
      return ctx.emit({ text: 'Right-click me, then Settings, to pick your anime!', silent: true });
    if (ctx.lastEvent) return ctx.emit({ ...ctx.lastEvent, silent: true });
    ctx.emit({ text: pick(ctx.IDLE_LINES), silent: true });
  });

  ipcMain.on('pet:menu', () => {
    Menu.buildFromTemplate([
      ...(ctx.updateReady ? [{ label: `Restart to update (v${ctx.updateReady})`, click: () => ctx.installUpdate() }] : []),
      { label: 'Settings', click: openSettings },
      { label: 'Hide for...', submenu: [
        { label: '1 hour', click: () => ctx.hideFor(1) },
        { label: '2 hours', click: () => ctx.hideFor(2) },
        { label: '4 hours', click: () => ctx.hideFor(4) },
        { label: 'Other amount... (in Settings)', click: openSettings },
      ] },
      { label: 'Sound', type: 'checkbox', checked: ctx.config.sound, click: (i) => { ctx.config.sound = i.checked; saveConfig(); } },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]).popup({ window: ctx.win });
  });

  ipcMain.on('pet:muteTitle', (_, id) => {
    if (id && !ctx.config.mutedIds.includes(id)) { ctx.config.mutedIds.push(id); saveConfig(); }
  });
};
