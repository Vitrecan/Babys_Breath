// STEP 8: reaction queue: one reaction at a time. Defines ctx.emit({ text, url, mediaId, silent })
const { shell } = require('electron');
const ctx = require('../core/ctx');
const { setState } = require('../core/helpers');

module.exports = async function step08_buildReactionQueue() {
  const drain = () => {
    if (ctx.busy || !ctx.queue.length || ctx.hiddenUntil > Date.now()) return; // wait while hidden
    ctx.busy = true;
    const evt = ctx.queue.shift();
    setState('react');
    ctx.win.webContents.send('pet:say', { text: evt.text, url: evt.url, mediaId: evt.mediaId, ms: 7000 });
    if (ctx.config.sound && !evt.silent) shell.beep();
    setTimeout(() => { ctx.busy = false; setState('idle'); drain(); }, 7500);
  };

  ctx.drain = drain;

  ctx.emit = (evt) => {
    if (evt.mediaId && ctx.config.mutedIds.includes(evt.mediaId)) return; // she muted this anime
    if (!evt.silent) ctx.lastEvent = evt;
    ctx.queue.push(evt);
    drain();
  };
};
