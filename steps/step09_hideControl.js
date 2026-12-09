// STEP 9: hide control. Defines ctx.hideFor(hours) and ctx.showPet().
// While hidden, news waits in the queue. The hide survives an app restart.
const ctx = require('../core/ctx');
const { saveConfig } = require('../core/helpers');

const MIN_HOURS = 0.25, MAX_HOURS = 72;

module.exports = async function step09_hideControl() {
  let timer = null;

  const hideMs = (ms) => {
    ctx.hiddenUntil = Date.now() + ms;
    ctx.config.hiddenUntil = ctx.hiddenUntil;
    saveConfig();
    ctx.win.hide();
    clearTimeout(timer);
    timer = setTimeout(() => ctx.showPet(), ms);
  };

  ctx.hideFor = (hours) => {
    const h = Math.min(Math.max(Number(hours) || 0, MIN_HOURS), MAX_HOURS);
    hideMs(h * 3600 * 1000);
  };

  ctx.showPet = () => {
    clearTimeout(timer);
    const wasHidden = ctx.hiddenUntil > 0;
    ctx.hiddenUntil = 0;
    ctx.config.hiddenUntil = 0;
    saveConfig();
    if (!ctx.win || ctx.win.isDestroyed()) return;
    ctx.win.showInactive();
    ctx.win.setAlwaysOnTop(true, 'screen-saver');
    if (wasHidden && ctx.queue.length) {
      const missed = ctx.queue.length;
      ctx.queue = ctx.queue.slice(-5); // do not replay a flood
      ctx.queue.unshift({ text: `Welcome back! ${missed} update${missed > 1 ? 's' : ''} while I was away.`, silent: true });
    }
    if (ctx.drain) ctx.drain();
  };

  // she restarted the laptop while the pet was hidden: stay hidden for the time left
  const left = (ctx.config.hiddenUntil || 0) - Date.now();
  if (left > 0) hideMs(left);
  else if (ctx.config.hiddenUntil) { ctx.config.hiddenUntil = 0; saveConfig(); }
};
