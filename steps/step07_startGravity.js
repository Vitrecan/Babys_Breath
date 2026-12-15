// STEP 7: gravity + safety net.
//  - If the pet is above the floor (dropped after a drag) it falls and lands.
//  - If it is below the floor (dropped into the taskbar) it is lifted back.
//  - Size watchdog: if the window ever grows or shrinks, it is repaired at once.
//  - Rescue: if the window ends up on no screen at all, it is brought back.
const { screen } = require('electron');
const ctx = require('../core/ctx');
const { setState, floorY, movePet } = require('../core/helpers');

const GRAVITY = 0.9;    // px per frame, per frame
const MAX_SPEED = 40;   // px per frame
const TOLERANCE = 2;    // px, absorbs rounding on scaled screens

function lostOffScreen() {
  const b = ctx.win.getBounds();
  return !screen.getAllDisplays().some((d) => {
    const r = d.bounds;
    return b.x < r.x + r.width && b.x + b.width > r.x && b.y < r.y + r.height && b.y + b.height > r.y;
  });
}

module.exports = async function step07_startGravity() {
  const tick = setInterval(() => {
    const b = ctx.brain;
    if (!ctx.win || ctx.win.isDestroyed()) return;
    const [x, y] = ctx.win.getPosition();

    if (lostOffScreen()) { // rescue
      const a = screen.getPrimaryDisplay().workArea;
      b.falling = false; b.dragging = false;
      movePet(a.x + 100, a.y + a.height - ctx.WIN_H);
      return;
    }

    const [w, h] = ctx.win.getSize(); // size watchdog
    if (Math.abs(w - ctx.WIN_W) > TOLERANCE || Math.abs(h - ctx.WIN_H) > TOLERANCE) {
      console.warn(`[size-drift] window was ${w}x${h}, repairing to ${ctx.WIN_W}x${ctx.WIN_H}`);
      movePet(x, y);
    }

    if (b.dragging) return;
    const floor = floorY();

    if (!b.falling) {
      if (y < floor - TOLERANCE) { b.falling = true; b.vy = 0; b.fy = y; }
      else { if (y > floor + TOLERANCE) movePet(x, floor); return; }
    }

    b.vy = Math.min(b.vy + GRAVITY, MAX_SPEED);
    b.fy = Math.min(b.fy + b.vy, floor); // own float position: rounding never accumulates
    movePet(x, b.fy);
    if (b.state !== 'fall' && b.state !== 'react') setState('fall');

    if (b.fy >= floor) { // landed
      b.falling = false; b.vy = 0;
      if (b.state === 'fall') setState('sit');
    }
  }, 16);
  ctx.timers.push(tick);
};
