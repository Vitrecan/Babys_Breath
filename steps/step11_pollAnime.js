// STEP 11: AniList poll: new episode, new season, new sequel.
// First sight of a title = baseline only, no reaction.
const ctx = require('../core/ctx');
const { anilist, titleOf, saveSeen } = require('../core/helpers');

function fireEpisode(m, ep) {
  const key = `${m.id}-${ep}`;
  if (ctx.fired.has(key)) return;
  ctx.fired.add(key);
  ctx.emit({ text: `Episode ${ep} of ${titleOf(m)} is out!`, url: m.siteUrl, mediaId: m.id });
}

async function pollAnimeOnce() {
  if (ctx.polling || !ctx.watchedIds.length) return;
  ctx.polling = true;
  try {
    const q = `query($ids:[Int]){ Page(perPage:50){ media(id_in:$ids, type:ANIME){
      id status siteUrl title{romaji english}
      nextAiringEpisode{ episode airingAt }
      relations{ edges{ relationType node{ id title{romaji english} } } } } } }`;
    ctx.airingTimers.forEach(clearTimeout);
    ctx.airingTimers = [];
    const index = [];
    for (let i = 0; i < ctx.watchedIds.length; i += 50) {
      const data = await anilist(q, { ids: ctx.watchedIds.slice(i, i + 50) });
      for (const m of data.Page.media) {
        const name = titleOf(m);
        index.push({ id: m.id, keys: [m.title.romaji, m.title.english].filter(Boolean).map((t) => t.toLowerCase()) });
        const sequels = m.relations.edges.filter((e) => e.relationType === 'SEQUEL').map((e) => e.node.id);
        const prev = ctx.seen.media[m.id];
        const nextEp = m.nextAiringEpisode ? m.nextAiringEpisode.episode : null;

        if (prev) {
          if (prev.status === 'NOT_YET_RELEASED' && m.status === 'RELEASING')
            ctx.emit({ text: `${name} just started airing!`, url: m.siteUrl, mediaId: m.id });
          if (prev.nextEp && (nextEp === null || nextEp > prev.nextEp)) fireEpisode(m, prev.nextEp);
          for (const id of sequels.filter((s) => !(prev.sequels || []).includes(s))) {
            const node = m.relations.edges.find((e) => e.node.id === id).node;
            ctx.emit({ text: `${name} got a sequel: ${titleOf(node)}!`, url: `https://anilist.co/anime/${id}`, mediaId: m.id });
          }
        }
        ctx.seen.media[m.id] = { status: m.status, nextEp, sequels };

        // exact-time timer so pet reacts on the dot, not at next poll
        if (m.nextAiringEpisode) {
          const delay = m.nextAiringEpisode.airingAt * 1000 - Date.now();
          if (delay > 0 && delay < 2 ** 31 - 1)
            ctx.airingTimers.push(setTimeout(() => fireEpisode(m, m.nextAiringEpisode.episode), delay));
        }
      }
    }
    ctx.titleIndex = index;
    saveSeen();
  } finally { ctx.polling = false; }
}

module.exports = async function step11_pollAnime() {
  const run = () => pollAnimeOnce().catch((e) => console.error('anime poll fail:', e.message));
  ctx.pollNow = run;
  await run();
  ctx.timers.push(setInterval(run, ctx.config.pollMinutes * 60 * 1000));
};
