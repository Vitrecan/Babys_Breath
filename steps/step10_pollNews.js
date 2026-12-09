// STEP 10: news watcher: RSS item must match a watched title AND a keyword
const ctx = require('../core/ctx');
const { saveSeen } = require('../core/helpers');

async function pollNewsOnce() {
  const KEYWORDS = /(adaptation|season|sequel|green-?lit|announce)/i;
  const firstRun = ctx.seen.news.length === 0;
  for (const feed of ctx.config.newsFeeds) {
    let xml;
    try { xml = await (await fetch(feed)).text(); } catch { continue; }
    for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
      const title = (item.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1];
      const link = (item.match(/<link>([\s\S]*?)<\/link>/) || [])[1];
      if (!title || !link || ctx.seen.news.includes(link)) continue;
      ctx.seen.news.push(link);
      if (firstRun) continue; // baseline
      const hay = title.toLowerCase();
      const hit = ctx.titleIndex.find((t) => t.keys.some((k) => k.length > 3 && hay.includes(k)));
      if (hit && KEYWORDS.test(title))
        ctx.emit({ text: `News: ${title.trim()}`, url: link.trim(), mediaId: hit.id });
    }
  }
  ctx.seen.news = ctx.seen.news.slice(-500);
  saveSeen();
}

module.exports = async function step10_pollNews() {
  const run = () => pollNewsOnce().catch((e) => console.error('news poll fail:', e.message));
  await run();
  ctx.timers.push(setInterval(run, ctx.config.pollMinutes * 60 * 1000));
};
