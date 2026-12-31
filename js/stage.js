// Conversation player: one exchange (two turns) on screen at a time.
import { el, action } from './ui.js';
import { P, CAST, scene as makeScene } from './scene.js';
import { speak, stopAudio } from './audio.js';
import { compare } from './tones.js';
import { cancelRecording } from './record.js';

// Word-for-word line built from each word's first meaning; names keep their pinyin.
const gloss = w => /^a (given )?name/.test(w.m) ? w.p : w.m.replace(/\s*\(.*?\)/g, '').split(/[,;]/)[0];
const literal = line => line.words.filter(w => w.p).map(gloss).join(' / ');
const wait = ms => new Promise(ok => setTimeout(ok, ms));

export function stage(l, showWord) {
  const [a, b, bg] = CAST[l.id] || ['david','xiaomei','park'];
  const who = { A: a, B: b };
  const pairs = [];
  for (let i = 0; i < l.lines.length; i += 2) pairs.push(l.lines.slice(i, i + 2));
  let at = 0, run = 0, auto = true, slow = false;

  const { node: scene, talk, actors } = makeScene({ bg, left: a, right: b });
  Object.values(actors).forEach(x => x.classList.remove('in'));
  const bar = el('div', { className: 'steps', role: 'progressbar' }, ...pairs.map((_, i) =>
    el('button', { ariaLabel: `Exchange ${i + 1}`, onclick: () => go(i) })));
  const say = el('div');

  const hush = () => { run++; stopAudio(); Object.values(actors).forEach(x => x.classList.remove('talking')); };
  const clear = () => [...talk.children].forEach(n => { n.classList.add('leave'); setTimeout(() => n.remove(), 330); });

  function bubble(line) {
    const text = line.words.map(w => w.h).join('');
    const node = el('div', { className: 'bubble ' + (line.speaker === 'A' ? 'left' : 'right') },
      el('div', { className: 'zh' }, ...line.words.map(w => w.p
        ? el('span', { className: 'word', textContent: w.h, onclick: e => { e.stopPropagation(); hush(); showWord(w); } })
        : w.h)),
      el('div', { className: 'py', textContent: line.pinyin }),
      el('div', { className: 'lit', textContent: 'Word for word: ' + literal(line) }),
      el('div', { className: 'en dim', textContent: line.english }));
    node.onclick = () => { hush(); turn(line, node, run); };
    return node;
  }

  async function turn(line, node, mine) {
    const actor = actors[line.speaker], p = P[who[line.speaker]];
    const text = line.words.map(w => w.h).join('');
    actor.classList.add('in', 'talking');
    cancelRecording();
    say.replaceChildren(compare(text));
    await Promise.all([speak(text, slow, false, { voice: p[5], male: p[6] }), wait(900 + text.length * 180)]);
    if (mine === run) actor.classList.remove('talking');
  }

  async function go(i, play = true) {
    hush();
    const mine = run;
    at = i;
    clear();
    say.replaceChildren();
    Object.values(actors).forEach(x => x.classList.remove('in'));
    [...bar.children].forEach((s, n) => s.classList.toggle('on', n <= at));
    prev.disabled = at === 0;
    next.disabled = at === pairs.length - 1;
    if (!play) return;
    await wait(350);
    if (mine !== run || !scene.isConnected) return;
    const nodes = pairs[at].map(bubble);
    nodes.forEach(n => n.classList.add('wait'));
    talk.replaceChildren(...nodes);
    for (const [n, line] of pairs[at].entries()) {
      if (mine !== run || !scene.isConnected) return;
      const node = nodes[n];
      node.classList.remove('wait');
      await turn(line, node, mine);
      if (mine !== run) return;
      await wait(400);
    }
    if (mine === run && auto && at < pairs.length - 1) { await wait(900); if (mine === run && scene.isConnected) go(at + 1); }
  }

  const prev = action('play', 'Back', { className: 'back', onclick: () => go(at - 1) });
  const next = action('play', 'Next', { onclick: () => go(at + 1) });
  const flag = (label, on, set) => {
    const btn = el('button', { textContent: label });
    btn.setAttribute('aria-pressed', on);
    btn.onclick = () => { on = !on; btn.setAttribute('aria-pressed', on); set(on); };
    return btn;
  };
  const box = el('div', { className: 'player' }, bar, scene,
    el('div', { className: 'row' }, prev, action('play', 'Play', { className: 'main', onclick: () => go(at) }), next),
    el('div', { className: 'row' }, flag('Auto', true, v => (auto = v)), flag('Slow', false, v => (slow = v))),
    say);
  go(0, false);
  return box;
}
