// STEP 1: load config + saved state from disk
const { app } = require('electron');
const path = require('path');
const ctx = require('../core/ctx');
const { readJson, saveConfig } = require('../core/helpers');

module.exports = async function step01_loadConfig() {
  const dir = app.getPath('userData');
  ctx.paths = { config: path.join(dir, 'config.json'), seen: path.join(dir, 'seen.json') };
  ctx.config = { ...ctx.DEFAULTS, ...readJson(ctx.paths.config, {}) };
  ctx.seen = { ...ctx.seen, ...readJson(ctx.paths.seen, {}) };
  ctx.firstRun = !ctx.config.firstRunDone;
  saveConfig();
};
