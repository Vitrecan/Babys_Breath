const petEl = document.getElementById('pet');
const bubble = document.getElementById('bubble');

let skin = null, state = 'idle', dir = 1, frame = 0, bubbleUrl = null, bubbleTimer = null;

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
  if (skin && skin.sheetUrl) {
    const [fw, fh] = skin.frameSize;
    const st = skin.states[state] || skin.states.idle;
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
    if (['walk', 'react', 'sleep'].includes(state)) petEl.classList.add('still-' + state);
  }
}
setInterval(render, 120);

window.pet.onSkin((s) => { skin = s; });
window.pet.onState((s) => { state = s.state; dir = s.dir; });
window.pet.onSay((m) => {
  bubble.textContent = m.text;
  bubbleUrl = m.url || null;
  bubble.style.display = 'block';
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => { bubble.style.display = 'none'; window.pet.hover(false); }, m.ms || 7000);
});

// click-through control: only grab mouse when over pet or bubble
for (const el of [petEl, bubble]) {
  el.addEventListener('mouseenter', () => window.pet.hover(true));
  el.addEventListener('mouseleave', () => window.pet.hover(false));
}
bubble.addEventListener('click', () => { if (bubbleUrl) window.pet.openUrl(bubbleUrl); bubble.style.display = 'none'; });

// drag
let dragging = false;
petEl.addEventListener('mousedown', () => { dragging = true; window.pet.dragStart(); });
window.addEventListener('mousemove', () => { if (dragging) window.pet.dragMove(); });
window.addEventListener('mouseup', () => { if (dragging) { dragging = false; window.pet.dragEnd(); } });
