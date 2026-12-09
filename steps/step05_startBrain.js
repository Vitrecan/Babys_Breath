// STEP 5: pet brain: state machine picks the next state on a random timer.
// Sometimes it chases the cursor. It never interrupts a fall, a drag, a reaction or a chase in progress.
const { screen } = require('electron');
const ctx = require('../core/ctx');
const { setState, pick, petDisplay } = require('../core/helpers');

const CHASE_CHANCE = 0.15;   // chance per decision
const CHASE_MAX_MS = 10000;  // give up after this long
const CHASE_MIN_GAP = 250;   // px: only chase if the cursor is at least this far away

function cursorWorthChasing() {
  if (!ctx.win || ctx.win.isDestroyed() || !ctx.win.isVisible()) return false;
  const [x] = ctx.win.getPosition();
  const c = screen.getCursorScreenPoint();
  if (screen.getDisplayNearestPoint(c).id !== petDisplay().id) return false; // pet cannot cross screens
  return Math.abs(c.x - (x + ctx.WIN_W / 2)) > CHASE_MIN_GAP;
}

module.exports = async function step05_startBrain() {
  const think = () => {
    const b = ctx.brain;
    const chasing = b.state === 'chase' && Date.now() < b.chaseUntil;
    if (!b.dragging && !b.falling && !chasing && b.state !== 'react') {
      if (Math.random() < CHASE_CHANCE && cursorWorthChasing()) {
        b.state = 'chase';
        b.chaseUntil = Date.now() + CHASE_MAX_MS;
      } else {
        b.state = pick(['idle', 'walk', 'walk', 'walk', 'sit', 'sleep']);
        if (b.state === 'walk') b.dir = pick([-1, 1]);
      }
      setState(b.state);
    }
    ctx.timers.push(setTimeout(think, 3000 + Math.random() * 5000));
  };
  think();
};
