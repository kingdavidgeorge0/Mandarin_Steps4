import { get, set, activity, today } from './storage.js';
import { speak } from './audio.js';
import { el, header, icon, buzz, confetti } from './ui.js';
import { face } from './avatar.js';
import { scene, CAST, P } from './scene.js';

const DAYS = [0, 1, 3, 7, 14, 30];
const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');

export function deck(lessons) {
  const cards = new Map();
  for (const l of lessons) if (get().seen?.[l.id] || get().done[l.id])
    for (const v of l.vocab) cards.set(v.h, { id: v.h, front: v.h, back: `${v.p} : ${v.m}`, say: v.h });
  for (const m of get().mistakes || [])
    cards.set('fix:' + m.better, { id: 'fix:' + m.better, front: `How should you say this? "${m.said}"`, back: `${m.better}\n${m.why}` });
  return [...cards.values()];
}
export const due = lessons => deck(lessons).filter(c => !(get().srs?.[c.id]?.due > today()));

export function reviewView(lessons, main) {
  const queue = due(lessons);
  const total = queue.length;
  let finished = 0;
  function next() {
    const c = queue.shift();
    header(c ? `Daily review · ${queue.length + 1} due` : 'Daily review', total ? finished / total : 1);
    if (!c) return main.replaceChildren(el('p', { className: 'card center',
      textContent: deck(lessons).length ? 'All done for now. Come back tomorrow.' : 'Open a lesson first to collect words.' }));
    const answer = el('p', { className: 'pre', textContent: c.back, hidden: true });
    const help = el('p', { className: 'dim center small', textContent: 'Tap to flip' });
    const rate = (step, again) => {
      const old = get().srs?.[c.id]?.box || 0;
      const box = again ? 0 : Math.max(1, Math.min(old + step, DAYS.length - 1));
      set({ srs: { ...get().srs, [c.id]: { box, due: day(again ? 0 : step ? DAYS[box] : 1) } } });
      activity(again ? 0 : 2);
      buzz(12);
      if (again) queue.push(c); else finished++;
      next();
    };
    const ratings = el('div', { className: 'ratings' }, ...[['again', 'Again', 'again', 0, true], ['hard', 'Hard', 'hard', 0], ['goodface', 'Good', 'good', 1], ['easy', 'Easy', 'easy', 2]]
      .map(([face_, label, cls, step, again]) => el('button', { className: cls, disabled: true, onclick: () => rate(step, again) }, icon(face_), label)));
    const reveal = () => {
      if (!answer.hidden) return;
      answer.hidden = false; help.hidden = true; card.classList.add('flipped'); buzz(12);
      [...ratings.children].forEach(b => (b.disabled = false));
    };
    const sound = c.say ? el('button', { className: 'round', ariaLabel: 'Play sound', onclick: e => { e.stopPropagation(); speak(c.say); } }, icon('speaker')) : null;
    const card = el('div', { className: 'flash', tabIndex: 0, onclick: reveal, onkeydown: e => { if (e.key === 'Enter') reveal(); } },
      el('div', { className: c.say ? 'zh big' : 'zh', textContent: c.front }), answer, sound,
      el('div', { className: 'peek' }, el('span', { textContent: "You've got this!" }), face()));
    main.replaceChildren(scene({ bg: 'home', left: 'david', right: 'teacher', compact: true, voice: 'A' }).node, card, help, ratings);
  }
  next();
}

const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

export function quizView(lesson, lessons, main) {
  const all = [...new Set(lessons.flatMap(l => l.lines.map(x => x.english)))];
  const questions = shuffle(lesson.lines).slice(0, 5);
  let i = 0, score = 0;
  function ask() {
    header(`Quiz · ${lesson.title}`, i / questions.length, `${Math.min(i + 1, questions.length)}/${questions.length}`);
    if (i === questions.length) {
      activity(score * 5);
      if (score === questions.length) confetti();
      return main.replaceChildren(el('h2', { textContent: `Score: ${score} of ${questions.length}` }),
        el('button', { className: 'main', textContent: 'Back to lesson', onclick: () => { location.hash = lesson.id; } }));
    }
    const q = questions[i], text = q.words.map(w => w.h).join('');
    const options = shuffle([q.english, ...shuffle(all.filter(e => e !== q.english)).slice(0, 3)]);
    let answered = false;
    const next = el('button', { className: 'main', textContent: 'Next', hidden: true, onclick: () => { i++; ask(); } });
    const buttons = options.map(o => el('button', { className: 'card', textContent: o, onclick: () => {
      if (answered) return;
      answered = true;
      if (o === q.english) score++;
      buttons.forEach(b => { if (b.textContent === q.english) b.textContent = '✓ ' + q.english; else if (b.textContent === o) b.textContent = '✗ ' + o; });
      next.hidden = false;
    } }));
    const [a, b, bg] = CAST[lesson.id];
    const id = q.speaker === 'A' ? a : b;
    const view = scene({ bg, left: a, right: b, voice: q.speaker });
    view.talk.append(el('div', { className: 'bubble ' + (q.speaker === 'A' ? 'left' : 'right') }, el('div', { className: 'zh', textContent: text }),
      el('button', { textContent: '▶ Play', onclick: () => speak(text, false, false, { voice: P[id][5], male: P[id][6] }) })));
    main.replaceChildren(view.node, ...buttons, next);
  }
  ask();
}
