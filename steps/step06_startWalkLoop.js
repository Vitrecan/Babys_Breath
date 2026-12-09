// STEP 6: walk loop: moves the window along the floor (the top edge of the taskbar).
// 'walk' wanders and bounces at screen edges. 'chase' heads for the cursor, then sits beside it.
const { screen } = require('electron');
const ctx = require('../core/ctx');
const { setState, petDisplay, floorY } = require('../core/helpers');

const CHASE_SPEEDUP = 1.6;
const CHASE_STOP_DISTANCE = 100; // px: sits this far from the cursor so it never covers it

module.exports = async function step06_startWalkLoop() {
  const tick = setInterval(() => {
    const b = ctx.brain;
    if (!ctx.win || ctx.win.isDestroyed() || b.dragging || b.falling) return;
    if (b.state !== 'walk' && b.state !== 'chase') return;

    const [x] = ctx.win.getPosition();
    const display = petDisplay();
    const area = display.workArea; // multi-monitor aware, taskbar excluded
    let speed = ctx.config.speed;

    if (b.state === 'chase') {
      const c = screen.getCursorScreenPoint();
      const dx = c.x - (x + ctx.WIN_W / 2);
      const cursorHere = screen.getDisplayNearestPoint(c).id === display.id;
      if (!cursorHere || Math.abs(dx) < CHASE_STOP_DISTANCE) { b.chaseUntil = 0; setState('sit'); return; } // arrived
      const d = dx > 0 ? 1 : -1;
      if (d !== b.dir) { b.dir = d; setState('chase'); } // turn around
      speed *= CHASE_SPEEDUP;
    }

    let nx = x + b.dir * speed;
    const minX = area.x - 64, maxX = area.x + area.width - ctx.WIN_W + 64; // window has 64px padding each side
    if (nx < minX || nx > maxX) {
      nx = Math.min(Math.max(nx, minX), maxX);
      if (b.state === 'chase') { b.chaseUntil = 0; setState('sit'); } // cursor is past the edge: sit at the wall
      else { b.dir *= -1; setState('walk'); }
    }
    ctx.win.setPosition(Math.round(nx), floorY());
  }, 16);
  ctx.timers.push(tick);
};
