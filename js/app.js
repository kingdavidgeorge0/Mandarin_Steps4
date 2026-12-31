import { get, set, streak } from './storage.js';
import { el, icon, action, header } from './ui.js';
import { face } from './avatar.js';
import { toast } from './audio.js';
import { lessonView } from './lessons.js';
import { talkView, stopTalk } from './talk.js';
import { tonesView } from './tones.js';
import { reviewView, quizView, deck, due } from './review.js';
import { listenView, stopListen } from './listen.js';
import { stopAudio } from './audio.js';
import { cancelRecording } from './record.js';
import { data } from './data.js';
import { keyCard, groqCard, backupCard, keyPrompt } from './settings.js';
import { reminderCard } from './remind.js';
import { widgets } from './widgets.js';

const main = document.getElementById('main');
const back = document.getElementById('back');
const theme = () => (document.documentElement.dataset.theme = get().theme || 'light');
theme();

let lessons = [];
const levels = ['Survival basics', 'Daily life', 'Social', 'Travel and services', 'Work and study', 'Opinions and debate'];
const go = hash => () => { location.hash = hash; };
const done = () => lessons.filter(l => get().done[l.id]).length;

const hero = () => el('button', { className: 'hero', onclick: go('talk') }, face(),
  el('span', {}, el('b', { textContent: 'AI Tutor Voice Chat' }), el('small', { textContent: 'Practise speaking any time' }), el('em', {}, icon('mic'), 'Chat with Mao Mao')));

// Draw the dashed trail from where the circles really are, so it fits any screen or text size.
function drawTrail(trail) {
  const stops = [...trail.querySelectorAll('.stop')];
  const svg = trail.querySelector('svg');
  if (!trail.offsetWidth || !stops.length) return;
  const origin = trail.getBoundingClientRect();
  const points = stops.map(s => {
    const n = s.querySelector('.node').getBoundingClientRect();
    return { x: n.left + n.width / 2 - origin.left, y: n.top + n.height / 2 - origin.top,
      top: s.offsetTop, bottom: s.offsetTop + s.offsetHeight };
  });
  let d = '';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], mid = (a.bottom + b.top) / 2, r = 14, dir = Math.sign(b.x - a.x);
    d += `M${a.x} ${a.y}V${mid - r}Q${a.x} ${mid} ${a.x + r * dir} ${mid}H${b.x - r * dir}Q${b.x} ${mid} ${b.x} ${mid + r}V${b.y}`;
  }
  svg.querySelector('path').setAttribute('d', d);
}
const watcher = new ResizeObserver(entries => entries.forEach(e => drawTrail(e.target)));

const DECOR = ['🎋', '🍵', '🏮', '🍊', '🗺️'];
let armed;

function trail(stops) {
  const box = el('div', { className: 'trail' });
  box.innerHTML = '<svg aria-hidden="true"><path/></svg>';
  box.append(...stops);
  watcher.observe(box);
  return box;
}

function home() {
  const next = lessons.find(l => !get().done[l.id]);
  const map = levels.map((title, i) => {
    const group = lessons.filter(l => l.level === i + 1);
    return el('details', { open: (next?.level || 1) === i + 1 },
      el('summary', { textContent: `Level ${i + 1}: ${title} · ${group.filter(l => get().done[l.id]).length}/${group.length}` }),
      trail(group.map((l, j) => {
        const status = get().done[l.id] ? 'done' : l === next ? 'current' : 'locked';
        const open = () => {
          // Later lessons ask for a second tap, but never block you.
          if (status === 'locked' && armed !== l.id) { armed = l.id; return toast('This comes later. Tap again to open it now.'); }
          location.hash = l.id;
        };
        return el('button', { className: 'stop ' + status, onclick: open },
          el('span', { className: 'node', textContent: status === 'done' ? '' : j + 1 }, status === 'done' ? icon('star') : null),
          el('span', { className: 'label' }, el('b', { textContent: l.title }),
            el('small', {}, `${l.zh} · `, status === 'locked' ? icon('lock') : null, status === 'done' ? 'Completed' : status === 'current' ? 'Start here' : 'Upcoming')),
          status === 'current' ? face('rider') : el('span', { className: 'decor', textContent: DECOR[j % 5] }));
      })));
  });
  main.replaceChildren(
    el('div', { className: 'levelhead' }, el('b', { textContent: 'Your path' }), el('span', { textContent: `${get().xp || 0} XP` })),
    el('progress', { className: 'gold', max: lessons.length, value: done() }),
    ...keyPrompt(),
    ...widgets(due(lessons).length),
    hero(),
    el('div', { className: 'tiles' },
      action('listen', 'Listening', { onclick: go('listen') }),
      action('tone', 'Tones', { onclick: go('tones') }),
      action('review', `Review (${due(lessons).length})`, { onclick: go('review') })),
    ...map);
}

function practice() {
  const item = (name, title, text, hash) => el('button', { className: 'card item', onclick: go(hash) },
    icon(name), el('span', {}, el('b', { textContent: title }), el('small', { textContent: text })));
  main.replaceChildren(hero(),
    item('listen', 'Endless listening', 'A patient teacher says everyday phrases, on repeat.', 'listen'),
    item('tone', 'Tone practice', 'Hear a tone and pick it, or say it yourself.', 'tones'),
    el('h2', { textContent: 'Role-play a scene' }),
    ...lessons.map(l => item('chat', l.title, `Level ${l.level}`, 'talk-' + l.id)));
}

function profile() {
  const stat = (value, label) => el('div', { className: 'card center' }, el('b', { className: 'zh', textContent: value }), el('div', { className: 'dim', textContent: label }));
  const mistakes = (get().mistakes || []).slice(-10).reverse();
  const test = get().test;
  main.replaceChildren(
    keyCard(),
    groqCard(),
    reminderCard(),
    el('div', { className: 'grid' }, stat(get().xp || 0, 'XP'), stat(streak(), 'day streak'), stat(done(), 'lessons done'), stat(deck(lessons).length, 'review cards'), stat((get().mistakes || []).length, 'corrections')),
    el('button', { className: 'wide', textContent: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', onclick: () => { set({ theme: theme() === 'dark' ? 'light' : 'dark' }); theme(); profile(); } }),
    el('button', { className: 'wide', textContent: 'Reset my voice range', onclick: e => { set({ range: null }); e.target.textContent = 'Voice range reset'; } }),
    test ? el('p', { className: 'card', textContent: `Tone checker test: caught ${test.caught}/${test.mistakes} mistakes, ${test.flagged}/${test.correct} false alarms.` }) : null,
    backupCard(),
    el('h2', { textContent: 'Recent corrections' }),
    ...(mistakes.length ? mistakes.map(m => el('div', { className: 'card' }, el('div', { className: 'dim', textContent: m.said }), el('b', { textContent: m.better }), el('div', { textContent: m.why })))
      : [el('p', { className: 'dim', textContent: 'Corrections from your conversations show up here.' })]));
}

document.getElementById('seal').append(face());
back.replaceChildren(icon('back'));

const TABS = [['', 'path', 'Path'], ['practice', 'practice', 'Practice'], ['review', 'review', 'Review'], ['profile', 'profile', 'Profile']];
const tabs = document.getElementById('tabs');
tabs.append(...TABS.map(([hash, name, label]) => el('button', { onclick: go(hash) }, icon(name), label)));

function route() {
  watcher.disconnect();
  stopTalk();
  stopListen();
  stopAudio();
  cancelRecording();
  const [page, id] = location.hash.slice(1).split('-');
  const l = lessons.find(x => x.id === (id || page));
  const top = ['', 'practice', 'profile'].includes(page);
  back.hidden = top;
  document.getElementById('seal').hidden = !top;
  document.getElementById('streak').replaceChildren(...(top ? [icon('flame'), `${streak()} ${streak() === 1 ? 'day' : 'days'}`] : []));
  header('Mandarin Steps');
  main.className = page === 'talk' ? 'chat' : '';
  const active = page === 'practice' || ['talk', 'listen', 'tones'].includes(page) ? 1 : page === 'review' ? 2 : page === 'profile' ? 3 : 0;
  [...tabs.children].forEach((t, i) => t.toggleAttribute('aria-current', i === active));
  if (page === 'talk') talkView(l, main);
  else if (page === 'practice') practice();
  else if (page === 'profile') profile();
  else if (page === 'listen') { header('Endless listening'); listenView(main); }
  else if (page === 'tones') tonesView(main);
  else if (page === 'review') reviewView(lessons, main);
  else if (page === 'quiz' && l) quizView(l, lessons, main);
  else if (l) lessonView(l, main);
  else home();
  scrollTo(0, 0);
}
back.onclick = go('');
addEventListener('hashchange', () => {
  if (!document.startViewTransition) return route();
  // A fast second tap skips the animation; that is fine.
  document.startViewTransition(route).ready.catch(() => {});
});
try {
  lessons = (await data()).lessons;
  route();
} catch {
  main.textContent = 'Could not load lessons. Check your connection and reload.';
}
navigator.serviceWorker?.register('sw.js').catch(() => {});
