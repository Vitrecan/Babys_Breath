/**
 * ANIME PET: ORCHESTRA FORMAT
 * Each step = one siloed function. Takes shared ctx. Does one job.
 * main() runs ORCHESTRA in order, one by one.
 */
const { app, BrowserWindow, Tray, Menu, screen, ipcMain, Notification, shell, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// ---------- shared context (the "sheet music") ----------
const ctx = {
  win: null, tray: null,
  paths: {},
  config: null,
  seen: { media: {}, news: [] },     // last-seen state, saved to disk
  fired: new Set(),                  // dedupe: "mediaId-episode"
  watchedIds: [],
  titles: [],                        // lowercase titles for news matching
  skin: null,
  brain: { state: 'idle', dir: 1, dragging: false, dragOffset: null },
  queue: [], busy: false,
  timers: [],
  emit: null,                        // filled in step 7
};

const WIN_W = 256, WIN_H = 200;
const DEFAULTS = {
  anilistUser: '',
  watchedIds: [],                    // used if no anilistUser
  pollMinutes: 20,
  muted: false,
  skinDir: '',
  speed: 2,
  newsFeeds: [
    'https://www.animenewsnetwork.com/all/rss.xml',
    'https://cr-news-api-service.prd.crunchyroll.com/v1/en-US/rss',
  ],
};

// ---------- small helpers ----------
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

// =====================================================
// STEP 1: load config + saved state
// =====================================================
async function step1_loadConfig(ctx) {
  const dir = app.getPath('userData');
  ctx.paths = { config: path.join(dir, 'config.json'), seen: path.join(dir, 'seen.json') };
  ctx.config = { ...DEFAULTS, ...readJson(ctx.paths.config, {}) };
  ctx.seen = { ...ctx.seen, ...readJson(ctx.paths.seen, {}) };
  saveConfig(); // write defaults so user can edit file
}

// =====================================================
// STEP 2: create transparent pet window
// =====================================================
async function step2_createPetWindow(ctx) {
  const { workArea } = screen.getPrimaryDisplay();
  ctx.win = new BrowserWindow({
    width: WIN_W, height: WIN_H,
    x: workArea.x + 100, y: workArea.y + workArea.height - WIN_H,
    frame: false, transparent: true, alwaysOnTop: true,
    skipTaskbar: true, hasShadow: false, resizable: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true },
  });
  ctx.win.setAlwaysOnTop(true, 'screen-saver');
  ctx.win.setIgnoreMouseEvents(true, { forward: true });
  await ctx.win.loadFile(path.join(__dirname, 'renderer', 'pet.html'));
}

// =====================================================
// STEP 3: load skin (default blob, or user upload)
// skinDir has skin.json + sheet.png  -> sprite sheet
// skinDir has any one .png/.jpg/.gif -> still image (bobs with CSS)
// =====================================================
async function step3_loadSkin(ctx) {
  const dir = ctx.config.skinDir;
  ctx.skin = null; // null = built-in default
  if (dir && fs.existsSync(dir)) {
    const meta = readJson(path.join(dir, 'skin.json'), null);
    if (meta && meta.sheet && fs.existsSync(path.join(dir, meta.sheet))) {
      ctx.skin = {
        sheetUrl: pathToFileURL(path.join(dir, meta.sheet)).href,
        frameSize: meta.frameSize, states: meta.states,
      };
    } else {
      const img = fs.readdirSync(dir).find((f) => /\.(png|jpe?g|gif|webp)$/i.test(f));
      if (img) ctx.skin = { stillUrl: pathToFileURL(path.join(dir, img)).href };
    }
  }
  ctx.win.webContents.send('pet:skin', ctx.skin);
}

// =====================================================
// STEP 4: mouse interaction (click-through, drag)
// =====================================================
async function step4_wireInteraction(ctx) {
  ipcMain.on('pet:hover', (_, over) => {
    if (!ctx.win) return;
    if (over) ctx.win.setIgnoreMouseEvents(false);
    else if (!ctx.brain.dragging) ctx.win.setIgnoreMouseEvents(true, { forward: true });
  });
  ipcMain.on('pet:dragStart', () => {
    const c = screen.getCursorScreenPoint(), [x, y] = ctx.win.getPosition();
    ctx.brain.dragging = true;
    ctx.brain.dragOffset = { x: c.x - x, y: c.y - y };
    setState('dragged');
  });
  ipcMain.on('pet:dragMove', () => {
    if (!ctx.brain.dragging) return;
    const c = screen.getCursorScreenPoint(), o = ctx.brain.dragOffset;
    ctx.win.setPosition(c.x - o.x, c.y - o.y);
  });
  ipcMain.on('pet:dragEnd', () => {
    ctx.brain.dragging = false;
    setState('idle');
  });
  ipcMain.on('pet:openUrl', (_, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
}

function setState(state) {
  ctx.brain.state = state;
  if (ctx.win && !ctx.win.isDestroyed())
    ctx.win.webContents.send('pet:state', { state, dir: ctx.brain.dir });
}

// =====================================================
// STEP 5: pet brain (state machine picks next state)
// idle -> walk -> sit -> sleep ; react + dragged are forced
// =====================================================
async function step5_startBrain(ctx) {
  const think = () => {
    const b = ctx.brain;
    if (!b.dragging && b.state !== 'react') {
      b.state = pick(['idle', 'walk', 'walk', 'walk', 'sit', 'sleep']);
      if (b.state === 'walk') b.dir = pick([-1, 1]);
      setState(b.state);
    }
    ctx.timers.push(setTimeout(think, 3000 + Math.random() * 5000));
  };
  think();
}

// =====================================================
// STEP 6: walk loop (moves window along bottom of screen)
// =====================================================
async function step6_startWalkLoop(ctx) {
  const tick = setInterval(() => {
    const b = ctx.brain;
    if (b.state !== 'walk' || b.dragging || !ctx.win) return;
    const [x, y] = ctx.win.getPosition();
    const area = screen.getDisplayNearestPoint({ x, y }).workArea; // multi-monitor aware
    let nx = x + b.dir * ctx.config.speed;
    const minX = area.x - 64, maxX = area.x + area.width - WIN_W + 64; // window has 64px padding each side
    if (nx < minX || nx > maxX) { b.dir *= -1; nx = Math.min(Math.max(nx, minX), maxX); setState('walk'); }
    ctx.win.setPosition(Math.round(nx), area.y + area.height - WIN_H);
  }, 16);
  ctx.timers.push(tick);
}

// =====================================================
// STEP 7: reaction queue (one reaction at a time)
// ctx.emit({ text, url }) from any source
// =====================================================
async function step7_buildReactionQueue(ctx) {
  const drain = () => {
    if (ctx.busy || !ctx.queue.length) return;
    ctx.busy = true;
    const evt = ctx.queue.shift();
    setState('react');
    ctx.win.webContents.send('pet:say', { text: evt.text, url: evt.url, ms: 7000 });
    if (!ctx.config.muted) shell.beep();
    if (!ctx.win.isVisible() && Notification.isSupported())
      new Notification({ title: 'Anime Pet', body: evt.text }).show();
    setTimeout(() => { ctx.busy = false; setState('idle'); drain(); }, 7500);
  };
  ctx.emit = (evt) => { ctx.queue.push(evt); drain(); };
}

// =====================================================
// STEP 8: resolve watchlist (AniList user, or manual ids)
// watched = CURRENT + PLANNING
// =====================================================
async function step8_resolveWatchlist(ctx) {
  const { anilistUser, watchedIds } = ctx.config;
  if (!anilistUser) { ctx.watchedIds = watchedIds; return; }
  try {
    const data = await anilist(
      `query($u:String){ MediaListCollection(userName:$u, type:ANIME, status_in:[CURRENT,PLANNING]){ lists{ entries{ mediaId } } } }`,
      { u: anilistUser });
    ctx.watchedIds = [...new Set(data.MediaListCollection.lists.flatMap((l) => l.entries.map((e) => e.mediaId)))];
  } catch (e) {
    console.error('watchlist fail:', e.message);
    ctx.watchedIds = watchedIds;
  }
}

// =====================================================
// STEP 9: AniList poll (new episode, new season, sequel)
// first sight of a title = baseline only, no reaction
// =====================================================
async function pollAnimeOnce() {
  const q = `query($ids:[Int]){ Page(perPage:50){ media(id_in:$ids, type:ANIME){
    id status siteUrl title{romaji english}
    nextAiringEpisode{ episode airingAt }
    relations{ edges{ relationType node{ id title{romaji english} } } } } } }`;
  const titles = [];
  for (let i = 0; i < ctx.watchedIds.length; i += 50) {
    const data = await anilist(q, { ids: ctx.watchedIds.slice(i, i + 50) });
    for (const m of data.Page.media) {
      const name = titleOf(m);
      titles.push(m.title.romaji.toLowerCase(), (m.title.english || '').toLowerCase());
      const sequels = m.relations.edges.filter((e) => e.relationType === 'SEQUEL').map((e) => e.node.id);
      const prev = ctx.seen.media[m.id];
      const nextEp = m.nextAiringEpisode ? m.nextAiringEpisode.episode : null;

      if (prev) {
        if (prev.status === 'NOT_YET_RELEASED' && m.status === 'RELEASING')
          ctx.emit({ text: `${name} just started airing!`, url: m.siteUrl });
        if (prev.nextEp && (nextEp === null || nextEp > prev.nextEp)) fireEpisode(m, prev.nextEp);
        for (const id of sequels.filter((s) => !(prev.sequels || []).includes(s))) {
          const node = m.relations.edges.find((e) => e.node.id === id).node;
          ctx.emit({ text: `${name} got a sequel: ${titleOf(node)}!`, url: `https://anilist.co/anime/${id}` });
        }
      }
      ctx.seen.media[m.id] = { status: m.status, nextEp, sequels };

      // exact-time timer so pet reacts on the dot, not at next poll
      if (m.nextAiringEpisode) {
        const delay = m.nextAiringEpisode.airingAt * 1000 - Date.now();
        if (delay > 0 && delay < 2 ** 31 - 1)
          ctx.timers.push(setTimeout(() => fireEpisode(m, m.nextAiringEpisode.episode), delay));
      }
    }
  }
  ctx.titles = titles.filter(Boolean);
  saveSeen();
}

function fireEpisode(m, ep) {
  const key = `${m.id}-${ep}`;
  if (ctx.fired.has(key)) return;
  ctx.fired.add(key);
  ctx.emit({ text: `Episode ${ep} of ${titleOf(m)} is out!`, url: m.siteUrl });
}

async function step9_pollAnime(ctx) {
  const run = () => pollAnimeOnce().catch((e) => console.error('anime poll fail:', e.message));
  await run();
  ctx.pollNow = run;
  ctx.timers.push(setInterval(run, ctx.config.pollMinutes * 60 * 1000));
}

// =====================================================
// STEP 10: news watcher (adaptation announcements)
// RSS item must match a watched title AND a keyword
// =====================================================
async function pollNewsOnce() {
  const KEYWORDS = /(adaptation|anime adaptation|season|sequel|green-?lit|announce)/i;
  const firstRun = ctx.seen.news.length === 0;
  for (const feed of ctx.config.newsFeeds) {
    let xml;
    try { xml = await (await fetch(feed)).text(); } catch { continue; }
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const title = (item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1];
      const link = (item.match(/<link>([\s\S]*?)<\/link>/) || [])[1];
      if (!title || !link || ctx.seen.news.includes(link)) continue;
      ctx.seen.news.push(link);
      if (firstRun) continue; // baseline
      const hay = title.toLowerCase();
      const hit = ctx.titles.some((t) => t.length > 3 && hay.includes(t));
      if (hit && KEYWORDS.test(title)) ctx.emit({ text: `News: ${title.trim()}`, url: link.trim() });
    }
  }
  ctx.seen.news = ctx.seen.news.slice(-500);
  saveSeen();
}

async function step10_pollNews(ctx) {
  const run = () => pollNewsOnce().catch((e) => console.error('news poll fail:', e.message));
  await run();
  ctx.timers.push(setInterval(run, ctx.config.pollMinutes * 60 * 1000));
}

// =====================================================
// STEP 11: tray icon + menu (mute, skin, config, quit)
// =====================================================
async function step11_createTray(ctx) {
  const icon = nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMklEQVR4nGP8z8Dwn4ECwEiJZkYGBgYGBgYGhv///zNQCDAyMDD8Z6AQMFLsAkoDAAD1WgQJ0cvGZQAAAABJRU5ErkJggg==');
  ctx.tray = new Tray(icon);
  const build = () => Menu.buildFromTemplate([
    { label: 'Poll now', click: () => { ctx.pollNow && ctx.pollNow(); } },
    { label: 'Muted', type: 'checkbox', checked: ctx.config.muted,
      click: (i) => { ctx.config.muted = i.checked; saveConfig(); } },
    { label: 'Choose pet folder...', click: async () => {
        const r = await dialog.showOpenDialog({ properties: ['openDirectory'] });
        if (r.canceled) return;
        ctx.config.skinDir = r.filePaths[0]; saveConfig(); await step3_loadSkin(ctx);
      } },
    { label: 'Use default pet', click: async () => { ctx.config.skinDir = ''; saveConfig(); await step3_loadSkin(ctx); } },
    { label: 'Open config file', click: () => shell.openPath(ctx.paths.config) },
    { label: 'Start on boot', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin,
      click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
  ctx.tray.setToolTip('Anime Pet');
  ctx.tray.setContextMenu(build());
}

// =====================================================
// ORCHESTRA: order matters. main runs each, one by one.
// =====================================================
const ORCHESTRA = [
  step1_loadConfig,
  step2_createPetWindow,
  step3_loadSkin,
  step4_wireInteraction,
  step5_startBrain,
  step6_startWalkLoop,
  step7_buildReactionQueue,
  step8_resolveWatchlist,
  step9_pollAnime,
  step10_pollNews,
  step11_createTray,
];

async function main() {
  for (const step of ORCHESTRA) {
    console.log('[orchestra] ->', step.name);
    try { await step(ctx); }
    catch (e) { console.error(`[orchestra] ${step.name} FAILED:`, e); }
  }
  console.log('[orchestra] all steps done');
}

app.on('window-all-closed', (e) => e.preventDefault()); // stay alive in tray
app.on('before-quit', () => ctx.timers.forEach((t) => { clearTimeout(t); clearInterval(t); }));
app.whenReady().then(main);
