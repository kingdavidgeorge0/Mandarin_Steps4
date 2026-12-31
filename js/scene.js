// The illustrated scene shared by lessons, chat and practice screens.
import { el } from './ui.js';
import { avatar } from './avatar.js';
import { onVoice } from './audio.js';

// skin, hair colour, hair style, clothes, extra, Gemini voice, male?
export const P = {
  david:   ['#8a5534','#1d1512','short','#cd3022','','Puck',true],
  xiaomei: ['#f0c29c','#241a18','bob','#0e8f6c','','Kore',false],
  student: ['#8a5534','#1d1512','short','#2f80ed','','Puck',true],
  teacher: ['#eebd96','#2b201d','bun','#7a4fb0','glasses','Aoede',false],
  barista: ['#e9b58c','#3a2418','short','#3b5d4a','apron','Charon',true],
  auntie:  ['#e4ac83','#5b514c','bun','#c96a1b','apron','Leda',false],
  ada:     ['#7b4a2d','#17100e','puffs','#e0487a','','Kore',false],
  chen:    ['#efc09a','#1e1715','short','#46566b','glasses','Charon',true],
  doctor:  ['#e9b890','#2a201c','bob','#f4f7f8','coat','Aoede',false],
  clerk:   ['#edbf98','#201815','bun','#243f73','','Leda',false]
};
// lesson: speaker A, speaker B, background
export const CAST = {
  '01':['david','xiaomei','party'], '02':['student','teacher','school'], '03':['barista','ada','cafe'],
  '04':['ada','auntie','market'], '05':['david','chen','street'], 201:['xiaomei','david','office'],
  202:['xiaomei','ada','home'], 301:['david','xiaomei','park'], 302:['ada','chen','park'],
  401:['david','clerk','hotel'], 402:['doctor','david','clinic'], 501:['chen','david','office'],
  502:['chen','ada','office'], 601:['ada','david','school'], 602:['xiaomei','chen','park']
};
const r = (x,y,w,h,f,rx=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
const c = (x,y,n,f) => `<circle cx="${x}" cy="${y}" r="${n}" fill="${f}"/>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
// wall colour, floor colour, props
const BG = {
  party:  ['#ffe3c2','#c98f63', many(9,i=>c(20+i*40,34+(i%2)*12,9,['#ff4a3b','#ffb703','#00c288'][i%3]))],
  school: ['#e7f1e4','#c7a27c', r(70,40,220,120,'#8a6a45',8)+r(78,48,204,104,'#2f6650',4)],
  cafe:   ['#f3dcc4','#8b5e41', r(30,60,130,12,'#8b5e41')+many(4,i=>r(42+i*30,38,18,22,'#fff',4))+r(220,30,100,120,'#bfe0ef',50)],
  market: ['#cfeaf5','#d9b98c', many(9,i=>r(i*40,0,40,56,i%2?'#fff':'#cd3022',8))+r(100,250,160,70,'#9a6a3c',6)+many(7,i=>c(116+i*21,248,12,i%2?'#e0342a':'#8fbf3a'))],
  street: ['#cde6fa','#9aa0a6', many(5,i=>r(i*76,70+(i%3)*40,64,260,['#f0b99a','#b9c8d8','#f4d98b'][i%3],4))+c(180,60,28,'#2f80ed')+r(177,88,6,180,'#555')],
  office: ['#e6eaf0','#a98d76', r(40,30,120,110,'#bfe0ef',6)+r(98,30,4,110,'#fff')+r(230,60,80,56,'#394252',6)+r(265,116,10,20,'#394252')],
  home:   ['#fbe8d3','#b98560', r(140,40,80,64,'#8a6a45',4)+r(148,48,64,48,'#bfe0ef')+r(90,230,180,90,'#d9735f',24)],
  park:   ['#d4efff','#7fbf6a', c(300,50,28,'#ffd45c')+many(3,i=>r(52+i*125,190,14,130,'#8a6a45')+c(59+i*125,180,44,'#4f9d5d'))],
  hotel:  ['#efe3f2','#7d5a6b', many(3,i=>c(120+i*60,50,22,'#fff')+r(119+i*60,36,2,14,'#555'))+r(200,240,150,80,'#8a5a3c',6)],
  clinic: ['#e2f4f1','#b8c7c9', r(150,36,60,60,'#fff',10)+r(174,44,12,44,'#cd3022')+r(158,60,44,12,'#cd3022')]
};
const scenery = (k, compact) => { const [wall, floor, props] = BG[k]; const grad = (id, from, to) => `<linearGradient id="${id}-${k}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
  return `<svg viewBox="0 0 360 400" preserveAspectRatio="xMidYMax ${compact ? 'meet' : 'slice'}" aria-hidden="true"><defs>${grad('wall','#fff',wall)}${grad('shade','#0000','#0004')}</defs>
    ${r(-1500,0,3360,400,`url(#wall-${k})`)}<path d="M0 0H130L300 318H120Z" fill="#fff" opacity=".22"/><g opacity=".9">${props}</g>
    ${r(-1500,200,3360,118,`url(#shade-${k})`).replace('/>',' opacity=".35"/>')}${r(-1500,318,3360,82,floor)}${r(-1500,318,3360,82,`url(#shade-${k})`)}${r(-1500,318,3360,4,'#fff8')}</svg>`; };

export function figure(id) {
  const [skin, hair, style, top, extra] = P[id];
  const back = style === 'bob' ? r(22,22,76,78,hair,34) : style === 'bun' ? c(60,16,15,hair) : style === 'puffs' ? c(26,34,19,hair)+c(94,34,19,hair) : '';
  return `<svg viewBox="0 0 120 170" aria-hidden="true">${back}
    ${r(14,100,92,90,top,38)}<path d="M76 101Q106 108 106 140V170H84Q92 130 76 101Z" fill="#0002"/>
    <path d="M32 128Q28 148 30 170M88 128Q92 148 90 170" stroke="#0003" stroke-width="3" fill="none"/>
    ${r(50,86,20,22,skin,8)}${r(50,90,20,8,'#0002',3)}<path d="M46 101Q60 118 74 101" fill="none" stroke="#fff9" stroke-width="4" stroke-linecap="round"/>
    ${c(25,64,7,skin)}${c(95,64,7,skin)}${c(60,60,36,skin)}
    <path d="M83 34Q103 62 86 84Q76 94 64 96Q92 78 83 34Z" fill="#0001"/>
    <path d="M24 56Q26 20 60 22Q96 20 96 56Q76 52 68 38Q52 54 24 56Z" fill="${hair}"/>
    <path d="M38 33Q50 25 66 27" stroke="#fff3" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M40 55Q47 51 54 55M66 55Q73 51 80 55" stroke="${hair}" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <g class="eyes">${c(47,64,4.5,'#241a18')}${c(73,64,4.5,'#241a18')}${c(48.5,62.5,1.4,'#fff')}${c(74.5,62.5,1.4,'#fff')}</g>
    <path d="M60 68Q57 73 61 74" stroke="#0004" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${c(40,75,6,'#ff4a3b33')}${c(80,75,6,'#ff4a3b33')}
    <ellipse class="mouth" cx="60" cy="81" rx="8" ry="3" fill="#7d2a22"/>
    ${extra === 'glasses' ? '<g fill="none" stroke="#333" stroke-width="2.5"><circle cx="47" cy="64" r="10"/><circle cx="73" cy="64" r="10"/><path d="M57 64h6"/></g>' : ''}
    ${extra === 'apron' ? '<path d="M42 116L38 100M78 116L82 100" stroke="#fff" stroke-width="3"/>' + r(36,116,48,60,'#fff',10) + r(48,136,24,14,'#0001',4) : ''}
    ${extra === 'coat' ? '<path d="M46 102L60 130L74 102Z" fill="#4aa3c7"/><path d="M60 130V170" stroke="#c3ced3" stroke-width="3"/>' : ''}</svg>`;
}
const art = (className, html) => { const d = el('div', { className }); d.innerHTML = html; return d; };

// left/right: a cast id, 'mao' or nothing. voice: the side that lights up while sound plays.
export function scene({ bg = 'park', left, right, compact = false, voice } = {}) {
  const talk = el('div', { className: 'bubbles' });
  const actors = {};
  let mao;
  const node = el('div', { className: 'stage' + (compact ? ' compact' : '') }, art('scenery', scenery(bg, compact)), talk);
  for (const [side, id, cls] of [['A', left, 'left'], ['B', right, 'right']]) {
    if (!id) continue;
    actors[side] = id === 'mao' ? el('div', { className: `actor ${cls} in` }, (mao = avatar())) : art(`actor ${cls} in`, figure(id));
    node.append(actors[side]);
  }
  const light = side => Object.entries(actors).forEach(([k, x]) => x.classList.toggle('talking', k === side));
  if (voice) {
    let seen = false;
    const off = onVoice(v => {
      if (node.isConnected) seen = true;
      else if (seen) return off();
      light(v > 0 ? voice : null);
    });
  }
  return { node, talk, actors, light, mao };
}
