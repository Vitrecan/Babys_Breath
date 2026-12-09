// STEP 6: walk loop: moves the window along the bottom of the screen
const { screen } = require('electron');
const ctx = require('../core/ctx');
const { setState } = require('../core/helpers');

module.exports = async function step06_startWalkLoop() {
  const tick = setInterval(() => {
    const b = ctx.brain;
    if (b.state !== 'walk' || b.dragging || !ctx.win) return;
    const [x, y] = ctx.win.getPosition();
    const area = screen.getDisplayNearestPoint({ x, y }).workArea; // multi-monitor aware
    let nx = x + b.dir * ctx.config.speed;
    const minX = area.x - 64, maxX = area.x + area.width - ctx.WIN_W + 64; // window has 64px padding each side
    if (nx < minX || nx > maxX) { b.dir *= -1; nx = Math.min(Math.max(nx, minX), maxX); setState('walk'); }
    ctx.win.setPosition(Math.round(nx), area.y + area.height - ctx.WIN_H);
  }, 16);
  ctx.timers.push(tick);
};
