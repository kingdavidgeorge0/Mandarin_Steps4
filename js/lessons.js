import { el, header, confetti, action, icon } from './ui.js';
import { stage } from './stage.js';
import { CHARS } from './chars.js';
export { el };
import { get, set, activity } from './storage.js';
import { speak } from './audio.js';

const PICTURES = { 老师: '🧑‍🏫', 学生: '🧑‍🎓', 咖啡: '☕', 茶: '🍵', 苹果: '🍎', 手机: '📱', 钱: '💰', 地铁站: '🚇', 冰: '🧊', 热: '🔥', 累: '😫', 忙: '🏃', 高兴: '😊', 休息: '🛌', 贵: '💸', 左: '⬅️', 中国: '🇨🇳', 尼日利亚: '🇳🇬' };

let allStrokes;
const strokeData = () => (allStrokes ||= fetch('vendor/strokes.json').then(r => r.json()));

function strokes(word) {
  const box = el('div', { className: 'row' });
  [...word].forEach((c, i) => {
    const cell = el('div', { className: 'stroke' });
    box.append(cell);
    const writer = window.HanziWriter?.create(cell, c, {
      width: 110, height: 110, padding: 6, strokeColor: '#c8473b', outlineColor: '#777777',
      charDataLoader: ch => strokeData().then(all => all[ch.codePointAt(0)])
    });
    cell.onclick = () => writer?.animateCharacter();
    setTimeout(() => writer?.animateCharacter(), i * 1500);
  });
  return box;
}

export function lessonView(l, main) {
  set({ seen: { ...get().seen, [l.id]: true } });
  const info = el('div', { className: 'card', hidden: true });
  const showWord = w => {
    info.hidden = false;
    const parts = [...w.h].filter(c => CHARS[c]);
    info.replaceChildren(el('b', { className: 'zh', textContent: w.h }), ` ${w.p} : ${w.m} `,
      el('button', { ariaLabel: 'Play word', onclick: () => speak(w.h) }, icon('speaker')),
      action('pen', 'Strokes', { onclick: e => { e.currentTarget.disabled = true; info.append(strokes(w.h)); } }),
      el('button', { ariaLabel: 'Close', onclick: () => (info.hidden = true) }, icon('close')),
      ...(w.h.length > 1 && parts.length ? [el('div', { className: 'dim', textContent: 'Characters (together they mean “' + w.m + '”):' }),
        el('div', { className: 'row' }, ...parts.map(c => el('button', { textContent: `${c}  ${CHARS[c]}`, onclick: () => speak(c) })))] : []));
  };
  const toggle = (name, label) => {
    const b = el('button', { textContent: label });
    const apply = () => {
      b.setAttribute('aria-pressed', get()[name]);
      main.classList.toggle('no-' + name, !get()[name]);
    };
    b.onclick = () => { set({ [name]: !get()[name] }); apply(); };
    apply();
    return b;
  };
  const done = el('button', { className: 'main' });
  const label = () => (done.textContent = get().done[l.id] ? '✓ Completed' : 'Mark complete');
  done.onclick = () => { if (!get().done[l.id]) { confetti(); activity(get().earned?.[l.id] ? 0 : 20); set({ earned: { ...get().earned, [l.id]: true } }); } set({ done: { ...get().done, [l.id]: !get().done[l.id] } }); label(); };
  label();
  info.style.cssText = 'position:sticky;top:8px;z-index:1';

  header(`${l.title} · ${l.zh}`);
  main.replaceChildren(
    el('p', { className: 'dim', textContent: l.scene + ' Tap any word for its meaning.' }),
    el('div', { className: 'row' }, toggle('pinyin', 'Pinyin'), toggle('english', 'English'), toggle('literal', 'Literal')),
    info, stage(l, showWord),
    action('mic', 'Practise this scene', { className: 'main wide', onclick: () => { location.hash = 'talk-' + l.id; } }),
    el('h3', { textContent: 'Key vocabulary' }),
    el('div', { className: 'card' }, ...l.vocab.map(v =>
      el('div', { textContent: `${v.h}  ${v.p} : ${v.m}`, onclick: () => speak(v.h) }))),
    el('div', { className: 'row' }, ...l.vocab.filter(v => PICTURES[v.h]).map(v =>
      el('button', { className: 'picture', onclick: () => speak(v.h) }, el('span', { textContent: PICTURES[v.h] }), el('b', { textContent: v.h }), el('small', { textContent: v.p })))),
    el('h3', { textContent: 'Grammar' }),
    ...l.grammar.map(g => el('div', { className: 'card', textContent: g })),
    el('h3', { textContent: 'Culture' }),
    el('div', { className: 'card', textContent: l.culture }),
    el('div', { className: 'row' }, done, el('button', { textContent: 'Take the quiz', onclick: () => { location.hash = 'quiz-' + l.id; } })));
}
