// STEP 8: turn her picked anime into the list of AniList ids to watch
const { syncWatchlist } = require('../core/helpers');

module.exports = async function step08_resolveWatchlist() { syncWatchlist(); };
