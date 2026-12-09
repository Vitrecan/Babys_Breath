// STEP 13: settings window IPC: search, add, remove, mute, sound, startup, pet picker, test
const { app, ipcMain, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const ctx = require('../core/ctx');
const { anilist, readJson, writeJson, saveConfig, syncWatchlist, setStartup, settingsState, loadSkin } = require('../core/helpers');

module.exports = async function step13_wireSettings() {
  const h = (name, fn) => ipcMain.handle('settings:' + name, async (_, arg) => fn(arg));

  h('getState', () => settingsState());

  h('search', async (q) => {
    const data = await anilist(
      `query($s:String){ Page(perPage:8){ media(search:$s, type:ANIME, isAdult:false, sort:SEARCH_MATCH){
        id format status seasonYear title{romaji english} coverImage{medium} } } }`, { s: q });
    return data.Page.media;
  });

  h('add', (item) => {
    if (!ctx.config.watched.some((w) => w.id === item.id)) ctx.config.watched.push(item);
    saveConfig(); syncWatchlist();
    if (ctx.pollNow) ctx.pollNow(); // first sight = baseline, no false reaction
    return settingsState();
  });

  h('remove', (id) => {
    ctx.config.watched = ctx.config.watched.filter((w) => w.id !== id);
    saveConfig(); syncWatchlist();
    return settingsState();
  });

  h('toggleMuteTitle', (id) => {
    const m = ctx.config.mutedIds;
    ctx.config.mutedIds = m.includes(id) ? m.filter((x) => x !== id) : [...m, id];
    saveConfig();
    return settingsState();
  });

  h('setSound', (on) => { ctx.config.sound = !!on; saveConfig(); return settingsState(); });
  h('setStartup', (on) => { setStartup(!!on); return settingsState(); });

  // She picks ONE file. We copy it into app data, so moving or deleting the original is fine.
  //   image (.gif .png .webp .jpg)  -> single-image pet (animated GIF/WebP keeps moving)
  //   .json (sprite sheet config)   -> sprite-sheet pet; the sheet image named inside is copied too
  const petDir = () => path.join(app.getPath('userData'), 'pet');

  h('pickSkin', async () => {
    const r = await dialog.showOpenDialog(ctx.settingsWin, {
      properties: ['openFile'],
      filters: [{ name: 'Pet image or sprite sheet', extensions: ['gif', 'png', 'webp', 'jpg', 'jpeg', 'json'] }],
    });
    if (r.canceled) return settingsState();
    const src = r.filePaths[0];
    let copies; // [{ from, to }]

    if (/\.json$/i.test(src)) {
      const meta = readJson(src, null);
      const sheet = meta && meta.sheet && path.join(path.dirname(src), path.basename(meta.sheet));
      if (!sheet || !fs.existsSync(sheet) || !meta.frameSize || !meta.states || !meta.states.idle) {
        dialog.showErrorBox('Cannot use this pet', 'The .json needs "sheet", "frameSize" and an "idle" state, and the sheet image must be next to it.');
        return settingsState();
      }
      copies = [{ from: sheet, to: path.basename(sheet) }];
      meta.sheet = path.basename(sheet);
      var skinMeta = meta;
    } else {
      copies = [{ from: src, to: 'pet' + path.extname(src).toLowerCase() }];
    }

    // checks passed: only now replace the old pet
    const dir = petDir();
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const c of copies) fs.copyFileSync(c.from, path.join(dir, c.to));
    if (skinMeta) writeJson(path.join(dir, 'skin.json'), skinMeta);

    ctx.config.skinDir = dir;
    ctx.config.skinName = path.basename(src);
    saveConfig();
    await loadSkin();
    return settingsState();
  });

  h('resetSkin', async () => {
    fs.rmSync(petDir(), { recursive: true, force: true });
    ctx.config.skinDir = ''; ctx.config.skinName = '';
    saveConfig(); await loadSkin();
    return settingsState();
  });

  h('hideFor', (hours) => { ctx.hideFor(hours); return settingsState(); });
  h('showNow', () => { ctx.showPet(); return settingsState(); });

  h('test', () => ctx.emit({ text: 'Hi! This is how I will tell you about new episodes!' }));
};
