// Shared context: the one object every step reads and writes.
const path = require('path');

const ROOT = path.join(__dirname, '..');

module.exports = {
  // constants
  ROOT,
  ICON: path.join(ROOT, 'assets', 'icon.png'),
  WIN_W: 256,
  WIN_H: 200,
  DEFAULTS: {
    watched: [],            // [{ id, title, cover }]
    mutedIds: [],           // anime she muted
    sound: true,
    pollMinutes: 20,
    skinDir: '',            // app-owned folder holding her copy of the pet
    skinName: '',           // original file name, for display
    hiddenUntil: 0,         // ms timestamp, 0 = visible
    speed: 2,
    firstRunDone: false,
    newsFeeds: [
      'https://www.animenewsnetwork.com/all/rss.xml',
      'https://cr-news-api-service.prd.crunchyroll.com/v1/en-US/rss',
    ],
  },
  IDLE_LINES: [
    'Hi! I am keeping an eye on your anime.',
    'No news yet. I will tell you!',
    'Need a snack break?',
    'Right-click me for settings.',
  ],

  // mutable state (filled in by steps)
  win: null, settingsWin: null, tray: null,
  paths: {},
  config: null,
  seen: { media: {}, news: [] },   // last-seen state, saved to disk
  fired: new Set(),                // dedupe: "mediaId-episode"
  watchedIds: [],
  titleIndex: [],                  // [{ id, keys: [lowercase titles] }]
  skin: null,
  brain: { state: 'idle', dir: 1, dragging: false, dragOffset: null, falling: false, vy: 0, fy: 0, chaseUntil: 0 },
  hiddenUntil: 0,                  // ms timestamp, 0 = visible
  queue: [], busy: false, lastEvent: null,
  timers: [], airingTimers: [],
  polling: false,
  firstRun: false,
  emit: null,                      // set by step08
  pollNow: null,                   // set by step11
  drain: null,                     // set by step08 (play queued reactions)
  hideFor: null,                   // set by step09 (hours)
  showPet: null,                   // set by step09
  updateReady: '',                 // version string once an update is downloaded (step16)
  installUpdate: null,             // set by step16
};
