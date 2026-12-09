// STEP 3: load pet skin (built-in blob, or the folder she picked)
const { loadSkin } = require('../core/helpers');

module.exports = async function step03_loadSkin() { await loadSkin(); };
