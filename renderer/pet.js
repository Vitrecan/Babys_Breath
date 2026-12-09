const petEl = document.getElementById('pet');
const bubble = document.getElementById('bubble');
const btext = document.getElementById('btext');
const bmute = document.getElementById('bmute');

let skin = null, state = 'idle', dir = 1, frame = 0, bubbleUrl = null, bubbleMediaId = null, bubbleTimer = null;

// built-in default pet: simple blob (still image mode)
const DEFAULT_STILL = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
     <ellipse cx="64" cy="76" rx="44" ry="40" fill="#ff9ec7"/>
     <circle cx="48" cy="70" r="6" fill="#222"/><circle cx="80" cy="70" r="6" fill="#222"/>
     <path d="M52 88 Q64 98 76 88" stroke="#222" stroke-width="4" fill="none"/>
   </svg>`);

function render() {
  petEl.style.setProperty('--dir', dir);
  petEl.className = '';
  const visual = state === 'chase' ? 'walk' : state; // chase looks like walking unless the sheet has its own row
  if (skin && skin.sheetUrl) {
    const [fw, fh] = skin.frameSize;
    const st = skin.states[state] || skin.states[visual] || skin.states.idle;
    frame = (frame + 1) % st.frames;
    petEl.style.width = fw + 'px';
    petEl.style.height = fh + 'px';
    petEl.style.backgroundImage = `url("${skin.sheetUrl}")`;
    petEl.style.backgroundPosition = `-${frame * fw}px -${st.row * fh}px`;
    petEl.style.transform = `scale(${(128 / fw) * dir}, ${128 / fh})`;
  } else {
    petEl.style.backgroundImage = `url("${(skin && skin.stillUrl) || DEFAULT_STILL}")`;
    petEl.style.backgroundSize = 'contain';
    petEl.style.transform = `scaleX(${dir})`;
    if (['walk', 'react', 'sleep', 'fall'].includes(visual)) petEl.classList.add('still-' + visual);
  }
}
setInterval(render, 120);

function hideBubble() { bubble.style.display = 'none'; window.pet.hover(false); }

window.pet.onSkin((s) => { skin = s; });
window.pet.onState((s) => { state = s.state; dir = s.dir; });
window.pet.onSay((m) => {
  btext.textContent = m.text;
  bubbleUrl = m.url || null;
  bubbleMediaId = m.mediaId || null;
  bmute.style.display = bubbleMediaId ? 'block' : 'none';
  bubble.style.display = 'block';
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, m.ms || 7000);
});

// click-through control: only grab mouse when over pet or bubble
for (const el of [petEl, bubble]) {
  el.addEventListener('mouseenter', () => window.pet.hover(true));
  el.addEventListener('mouseleave', () => window.pet.hover(false));
}
bubble.addEventListener('click', () => { if (bubbleUrl) window.pet.openUrl(bubbleUrl); hideBubble(); });
bmute.addEventListener('click', (e) => {
  e.stopPropagation();
  window.pet.muteTitle(bubbleMediaId);
  btext.textContent = 'OK, I will stay quiet about that one.';
  bmute.style.display = 'none';
  bubbleUrl = null;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, 2500);
});

// drag vs click vs right-click
let dragging = false, moved = false;
petEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  dragging = true; moved = false; window.pet.dragStart();
});
window.addEventListener('mousemove', () => { if (dragging) { moved = true; window.pet.dragMove(); } });
window.addEventListener('mouseup', () => {
  if (!dragging) return;
  dragging = false; window.pet.dragEnd();
  if (!moved) window.pet.click();
});
petEl.addEventListener('contextmenu', (e) => { e.preventDefault(); window.pet.menu(); });
