// STEP 7: gravity. If the pet is above the floor (dropped after a drag), it falls and lands.
// Also pulls it back up if it was dropped below the floor (into the taskbar).
const ctx = require('../core/ctx');
const { setState, floorY } = require('../core/helpers');

const GRAVITY = 0.9;    // px per frame, per frame
const MAX_SPEED = 40;   // px per frame
const TOLERANCE = 2;    // px, avoids jitter from rounding on scaled screens

module.exports = async function step07_startGravity() {
  const tick = setInterval(() => {
    const b = ctx.brain;
    if (!ctx.win || ctx.win.isDestroyed() || b.dragging) return;

    const [x, y] = ctx.win.getPosition();
    const floor = floorY();

    if (!b.falling) {
      if (y < floor - TOLERANCE) { b.falling = true; b.vy = 0; }
      else { if (y > floor + TOLERANCE) ctx.win.setPosition(x, floor); return; }
    }

    b.vy = Math.min(b.vy + GRAVITY, MAX_SPEED);
    const ny = Math.min(y + b.vy, floor);
    ctx.win.setPosition(x, Math.round(ny));
    if (b.state !== 'fall' && b.state !== 'react') setState('fall');

    if (ny >= floor) { // landed
      b.falling = false; b.vy = 0;
      if (b.state === 'fall') setState('sit');
    }
  }, 16);
  ctx.timers.push(tick);
};
