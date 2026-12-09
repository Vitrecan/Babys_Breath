// STEP 5: pet brain: state machine picks next state on a random timer
const ctx = require('../core/ctx');
const { setState, pick } = require('../core/helpers');

module.exports = async function step05_startBrain() {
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
};
