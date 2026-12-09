// STEP 11: settings window IPC: search, add, remove, mute, sound, startup, pet picker, test
const { ipcMain, dialog } = require('electron');
const ctx = require('../core/ctx');
const { anilist, saveConfig, syncWatchlist, setStartup, settingsState, loadSkin } = require('../core/helpers');

module.exports = async function step11_wireSettings() {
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
  h('setStartup', (on) => { setStartup(!!on); return { ...settingsState(), startup: !!on }; });

  h('pickSkin', async () => {
    const r = await dialog.showOpenDialog(ctx.settingsWin, { properties: ['openDirectory'] });
    if (!r.canceled) { ctx.config.skinDir = r.filePaths[0]; saveConfig(); await loadSkin(); }
    return settingsState();
  });
  h('resetSkin', async () => { ctx.config.skinDir = ''; saveConfig(); await loadSkin(); return settingsState(); });

  h('test', () => ctx.emit({ text: 'Hi! This is how I will tell you about new episodes!' }));
};
