import { get, today, streak } from './storage.js';
import { el, icon } from './ui.js';
import { speak, unlockAudio } from './audio.js';
import { data } from './data.js';

const GOAL = 30; // XP a day

export function widgets(cards) {
  const xp = get().day?.date === today() ? get().day.xp : 0;
  const goal = el('div', { className: 'card' }, el('small', { className: 'dim', textContent: "Today's goal" }),
    el('b', { className: 'widget-big', textContent: `${Math.min(xp, GOAL)}/${GOAL} XP` }),
    el('progress', { className: 'gold', max: GOAL, value: xp }),
    el('small', { textContent: xp >= GOAL ? 'Done for today' : streak() ? `${streak()} day streak` : 'Start a streak today' }));
  const review = el('button', { className: 'card', onclick: () => { location.hash = 'review'; } },
    el('small', { className: 'dim', textContent: 'Ready to review' }),
    el('b', { className: 'widget-big', textContent: String(cards) }), el('small', { textContent: cards === 1 ? 'card' : 'cards' }));
  const phrase = el('div', { className: 'card' }, el('small', { className: 'dim', textContent: 'Phrase of the day' }));
  data().then(({ phrases }) => {
    const list = phrases.filter(p => !p.slang);
    const p = list[Math.floor(Date.parse(today()) / 864e5) % list.length];
    phrase.append(el('div', { className: 'line' },
      el('div', { style: 'flex:1' }, el('div', { className: 'zh', textContent: p.h }), el('div', { textContent: p.p }), el('div', { className: 'dim', textContent: p.m })),
      el('button', { className: 'round', ariaLabel: 'Play phrase', onclick: () => { unlockAudio(); speak(p.h); } }, icon('speaker'))));
  }).catch(() => phrase.remove());
  return [el('div', { className: 'grid' }, goal, review), phrase];
}
