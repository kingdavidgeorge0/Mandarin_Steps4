// Mao Mao, the red panda tutor. Original artwork drawn for this app.
import { el } from './ui.js';
import { onVoice } from './audio.js';

const ART = `<svg viewBox="0 0 200 200" role="img" aria-label="Mao Mao the red panda">
<circle class="ring" cx="100" cy="100" r="94"/>
<g class="body">
<g class="tail" fill="none" stroke-linecap="round" stroke-width="28"><path d="M135 168q48 4 40-48" stroke="#d9602f"/><path d="M135 168q48 4 40-48" stroke="#8f321c" stroke-width="28" stroke-dasharray="12 18" stroke-linecap="butt"/></g>
<path d="M58 186q-4-58 42-58t42 58q-42 12-84 0z" fill="#d9602f"/>
<path d="M74 187q0-36 26-36t26 36q-26 6-52 0z" fill="#4a241c"/>
<g class="paw"><path d="M64 150q-22-4-26-28" stroke="#4a241c" stroke-width="19" stroke-linecap="round" fill="none"/></g>
<path d="M66 134q34 22 68 0l-4 16q-30 16-60 0z" fill="#00a878"/><path d="M116 148l14 24-18-5z" fill="#00a878"/>
<g class="head">
<path d="M46 66Q30 16 80 36zM154 66q16-50-34-30z" fill="#d9602f" stroke="#d9602f" stroke-width="10" stroke-linejoin="round"/>
<path d="M50 56q-6-26 22-18zM150 56q6-26-22-18z" fill="#fff6ea"/>
<ellipse cx="100" cy="87" rx="62" ry="53" fill="#e56f38"/>
<g fill="#fff6ea"><ellipse cx="73" cy="63" rx="13" ry="8" transform="rotate(-20 73 63)"/><ellipse cx="127" cy="63" rx="13" ry="8" transform="rotate(20 127 63)"/>
<path d="M39 92q16-10 33 6 7 22-10 28-20-10-23-34zM161 92q-16-10-33 6-7 22 10 28 20-10 23-34z"/><ellipse cx="100" cy="112" rx="30" ry="23"/></g>
<path d="M72 92q-6 20-20 30M128 92q6 20 20 30" stroke="#a63c20" stroke-width="7" stroke-linecap="round" fill="none"/>
<g class="eyes" fill="#2a1712"><circle cx="76" cy="85" r="9"/><circle cx="124" cy="85" r="9"/><g fill="#fff"><circle cx="79" cy="82" r="3"/><circle cx="127" cy="82" r="3"/></g></g>
<path d="M91 102q9-6 18 0-2 8-9 10-7-2-9-10z" fill="#2a1712"/>
<path class="smile" d="M87 117q7 8 13-2 6 10 13 2" fill="none" stroke="#2a1712" stroke-width="3.5" stroke-linecap="round"/>
<ellipse class="mouth" cx="100" cy="122" rx="9" ry="0" fill="#7a2418"/>
</g></g></svg>`;

export const face = (cls = '') => el('span', { className: 'mao ' + cls, innerHTML: ART });

export function avatar() {
  const node = el('div', { className: 'avatar idle', innerHTML: ART });
  const mouth = node.querySelector('.mouth'), smile = node.querySelector('.smile');
  let level = 0, state = 'idle';
  const off = onVoice(v => {
    if (!node.isConnected) return off();
    level += (v - level) * 0.5;
    const open = v > 0 && level > 0.06;
    mouth.setAttribute('ry', open ? 2 + level * 9 : 0);
    mouth.setAttribute('rx', open ? 11 - level * 3 : 9);
    smile.style.opacity = open ? 0 : 1;
    node.className = 'avatar ' + (v > 0 ? 'speaking' : state);
  });
  node.set = s => { state = s; node.className = 'avatar ' + s; };
  return node;
}
