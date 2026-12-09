const $ = (id) => document.getElementById(id);
let state = null, timer = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderMine() {
  const box = $('mine');
  if (!state.watched.length) { box.innerHTML = '<div class="muted">Nothing yet. Search above and add your first anime.</div>'; return; }
  box.innerHTML = state.watched.map((w) => {
    const muted = state.mutedIds.includes(w.id);
    return `<div class="row"><img src="${esc(w.cover || '')}"><div class="t"><b>${esc(w.title)}</b>
      <small>${muted ? 'Muted' : 'Watching'}</small></div>
      <button class="ghost" data-mute="${w.id}">${muted ? 'Unmute' : 'Mute'}</button>
      <button class="ghost" data-del="${w.id}">Remove</button></div>`;
  }).join('');
}

function renderOptions() {
  $('sound').checked = state.sound;
  $('startup').checked = state.startup;
  $('startup').disabled = !state.packaged;
  $('startupNote').textContent = state.packaged ? '' : 'Only works in the installed app, not when started with npm start.';
  $('skinName').textContent = state.skinName || 'Built-in pet';
  $('welcome').style.display = state.firstRun ? 'block' : 'none';
  $('version').textContent = 'Version ' + state.version + (state.updateReady ? '  (update ' + state.updateReady + ' ready, restart to install)' : '');
  const hiding = state.hiddenUntil > Date.now();
  $('hideNote').textContent = hiding
    ? 'Hidden until ' + new Date(state.hiddenUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Pet is visible';
  renderMine();
}

async function refresh() { state = await window.api.getState(); renderOptions(); }

async function doSearch(q) {
  const status = $('status');
  if (q.trim().length < 2) { $('results').innerHTML = ''; status.textContent = ''; return; }
  status.textContent = 'Searching...';
  try {
    const items = await window.api.search(q.trim());
    status.textContent = items.length ? '' : 'No results.';
    const have = new Set(state.watched.map((w) => w.id));
    $('results').innerHTML = items.map((m) => {
      const title = m.title.english || m.title.romaji;
      return `<div class="row"><img src="${esc(m.coverImage.medium || '')}"><div class="t"><b>${esc(title)}</b>
        <small>${esc([m.format, m.seasonYear, m.status].filter(Boolean).join(' · '))}</small></div>
        <button data-add="${m.id}" ${have.has(m.id) ? 'disabled' : ''}>${have.has(m.id) ? 'Added' : 'Add'}</button></div>`;
    }).join('');
    $('results')._items = items;
  } catch (e) {
    status.textContent = 'Could not search. Check your internet and try again.';
  }
}

$('q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => doSearch(e.target.value), 350); });

$('results').addEventListener('click', async (e) => {
  const id = e.target.dataset && e.target.dataset.add;
  if (!id) return;
  const m = $('results')._items.find((x) => String(x.id) === id);
  e.target.disabled = true; e.target.textContent = 'Added';
  state = await window.api.add({ id: m.id, title: m.title.english || m.title.romaji, cover: m.coverImage.medium });
  renderOptions();
});

$('mine').addEventListener('click', async (e) => {
  const d = e.target.dataset || {};
  if (d.del) state = await window.api.remove(Number(d.del));
  if (d.mute) state = await window.api.toggleMuteTitle(Number(d.mute));
  renderOptions();
  if ($('q').value) doSearch($('q').value);
});

$('sound').addEventListener('change', async (e) => { state = await window.api.setSound(e.target.checked); renderOptions(); });
$('startup').addEventListener('change', async (e) => { state = await window.api.setStartup(e.target.checked); renderOptions(); });
$('pickSkin').addEventListener('click', async () => { state = await window.api.pickSkin(); renderOptions(); });
$('resetSkin').addEventListener('click', async () => { state = await window.api.resetSkin(); renderOptions(); });
$('hide').addEventListener('click', async () => {
  const h = Number($('hours').value);
  if (!(h > 0)) { $('hideNote').textContent = 'Type a number of hours, like 1 or 0.5'; return; }
  state = await window.api.hideFor(h); renderOptions();
});
$('showNow').addEventListener('click', async () => { state = await window.api.showNow(); renderOptions(); });
$('test').addEventListener('click', () => window.api.test());

refresh();
