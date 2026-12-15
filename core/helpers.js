// Shared helpers used by several steps. No step logic lives here.
const { app, BrowserWindow, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const ctx = require('./ctx');

const readJson = (p, fallback) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; } };
const writeJson = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2));
const saveSeen = () => writeJson(ctx.paths.seen, ctx.seen);
const saveConfig = () => writeJson(ctx.paths.config, ctx.config);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const titleOf = (m) => m.title.english || m.title.romaji;

async function anilist(query, variables) {
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error('AniList ' + res.status);
  return (await res.json()).data;
}

function setState(state) {
  ctx.brain.state = state;
  if (ctx.win && !ctx.win.isDestroyed())
    ctx.win.webContents.send('pet:state', { state, dir: ctx.brain.dir });
}

// which screen the pet is on (by window centre), and where its floor is (top of taskbar)
function petDisplay() {
  const [x, y] = ctx.win.getPosition();
  return screen.getDisplayNearestPoint({ x: x + ctx.WIN_W / 2, y: y + ctx.WIN_H / 2 });
}
// The ONLY way the pet window is moved. It always passes the full size, because on Windows
// with fractional display scaling, a bare setPosition can make the window drift or grow.
function movePet(x, y) {
  ctx.win.setBounds({ x: Math.round(x), y: Math.round(y), width: ctx.WIN_W, height: ctx.WIN_H });
}

function floorY() {
  const a = petDisplay().workArea; // work area = screen minus taskbar
  return a.y + a.height - ctx.WIN_H;
}

function syncWatchlist() { ctx.watchedIds = ctx.config.watched.map((w) => w.id); }

function setStartup(on) { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: on }); }

function settingsState() {
  return {
    watched: ctx.config.watched,
    mutedIds: ctx.config.mutedIds,
    sound: ctx.config.sound,
    startup: app.getLoginItemSettings().openAtLogin,
    skinName: ctx.config.skinName,
    firstRun: ctx.firstRun,
    packaged: app.isPackaged,
    hiddenUntil: ctx.hiddenUntil,
    version: app.getVersion(),
    updateReady: ctx.updateReady,
  };
}

function openSettings() {
  if (ctx.settingsWin && !ctx.settingsWin.isDestroyed()) { ctx.settingsWin.show(); ctx.settingsWin.focus(); return; }
  ctx.settingsWin = new BrowserWindow({
    width: 580, height: 760, title: 'Babys Breath', icon: ctx.ICON, autoHideMenuBar: true,
    webPreferences: { preload: path.join(ctx.ROOT, 'preload-settings.js'), contextIsolation: true },
  });
  ctx.settingsWin.setMenu(null);
  ctx.settingsWin.loadFile(path.join(ctx.ROOT, 'renderer', 'settings.html'));
}

// skinDir has skin.json + sheet.png -> sprite sheet; any one image -> still; else built-in default
async function loadSkin() {
  const dir = ctx.config.skinDir;
  ctx.skin = null;
  if (dir && fs.existsSync(dir)) {
    const meta = readJson(path.join(dir, 'skin.json'), null);
    if (meta && meta.sheet && fs.existsSync(path.join(dir, meta.sheet))) {
      ctx.skin = { sheetUrl: pathToFileURL(path.join(dir, meta.sheet)).href, frameSize: meta.frameSize, states: meta.states };
    } else {
      const img = fs.readdirSync(dir).find((f) => /\.(png|jpe?g|gif|webp)$/i.test(f));
      if (img) ctx.skin = { stillUrl: pathToFileURL(path.join(dir, img)).href };
    }
  }
  if (ctx.win && !ctx.win.isDestroyed()) ctx.win.webContents.send('pet:skin', ctx.skin);
}

module.exports = {
  readJson, writeJson, saveSeen, saveConfig, pick, titleOf, anilist,
  setState, petDisplay, floorY, movePet, syncWatchlist, setStartup, settingsState, openSettings, loadSkin,
};
