import { get, set, activity } from './storage.js';
import { speak, toast } from './audio.js';
import { data } from './data.js';
import { speech } from './gemini.js';
import { el, header, buzz, confetti, action } from './ui.js';
import { scene } from './scene.js';
import { track, voiced, judge, ideal, splitTwo } from './pitch.js';
import { recordButton, decode } from './record.js';

const NAMES = { 1: '1st (high, level)', 2: '2nd (rising)', 3: '3rd (low)', 4: '4th (falling)' };

export function graph(curves) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '-4 -4 208 108');
  svg.classList.add('graph');
  for (const [values, color, dash] of curves) {
    if (values.length < 2) continue;
    const p = document.createElementNS(ns, 'polyline');
    p.setAttribute('points', values.map((v, i) => `${(i * 200) / (values.length - 1)},${100 - Math.max(0, Math.min(1, v)) * 100}`).join(' '));
    p.setAttribute('style', `fill:none;stroke:${color};stroke-width:4;stroke-dasharray:${dash || 'none'}`);
    svg.append(p);
  }
  return svg;
}

export async function tonesView(main) {
  let items;
  try { items = (await data()).tones; } catch { return toast('Could not load tone drills.'); }
  if (!location.hash.startsWith('#tones')) return;
  let index = 0, mode = 'listen';
  const range = () => get().range;
  const box = el('div');

  const chart = el('div', { className: 'row' }, ...[1, 2, 3, 4].map(t =>
    el('div', { className: 'mini' }, el('small', { textContent: NAMES[t] }), graph([[ideal(t), 'var(--accent)']]))));

  function setup() {
    const steps = [['Say a HIGH, level "mā"', 'hi'], ['Say a sharply falling "mà", ending as low as is comfortable', 'lo']];
    let step = 0, hi;
    const text = el('p', { textContent: steps[0][0] });
    const b = action('mic', 'Record', { className: 'main' });
    b.onclick = () => recordButton(b, samples => {
      const st = voiced(track(samples, 16000)).sort((x, y) => x - y);
      if (st.length < 10) return toast('Too quiet or short. Try again.');
      if (step === 0) { hi = st[Math.floor(st.length / 2)]; step = 1; text.textContent = steps[1][0]; return; }
      const lo = st[Math.floor(st.length * 0.05)];
      if (hi - lo < 4) return toast('Make the fall bigger and try again.');
      set({ range: { lo, hi } });
      drill();
    }, toast);
    box.replaceChildren(el('div', { className: 'card' }, el('h3', { textContent: 'First, find your voice range' }), text, b));
  }

  function drill() {
    const [hanzi, pinyin, tones, english] = items[index];
    const expected = [...tones].map(Number);
    if (tones === '33') expected[0] = 2;
    const result = el('div');
    let last;
    const b = action('mic', 'Record me', { className: 'main' });
    b.onclick = () => recordButton(b, samples => {
      const frames = track(samples, 16000);
      const parts = expected.length === 2 ? splitTwo(frames) : [voiced(frames)];
      last = parts.map((p, i) => judge(p, expected[i], range()));
      activity();
      result.replaceChildren(...last.map((r, i) => el('div', { className: 'card' },
        el('b', { textContent: (expected.length > 1 ? `Syllable ${i + 1}: ` : '') +
          (r.verdict === 'right' ? '✓ Shape matches' : r.verdict === 'wrong' ? `✗ Sounded like the ${NAMES[r.heard]} tone` : '? Unsure, try again') }),
        graph([[ideal(expected[i]), 'var(--dim)', '8 6'], [r.curve, 'var(--accent)']]),
        el('small', { className: 'dim', textContent: 'Dashed: target. Solid: you.' }))), tester());
    }, toast);

    // Lets a native speaker measure how reliable the checker is.
    function tester() {
      const t = get().test || { mistakes: 0, caught: 0, correct: 0, flagged: 0 };
      const score = el('small', { className: 'dim' });
      const show = () => {
        const s = get().test || t;
        score.textContent = `Mistakes caught: ${s.caught}/${s.mistakes} (goal 80%+). False alarms: ${s.flagged}/${s.correct} (goal under 10%).`;
      };
      const mark = wrongOnPurpose => {
        if (!last) return toast('Record again first.');
        const s = { ...(get().test || t) };
        const flagged = last.some(r => r.verdict === 'wrong');
        if (wrongOnPurpose) { s.mistakes++; if (flagged) s.caught++; } else { s.correct++; if (flagged) s.flagged++; }
        set({ test: s }); last = null; show();
      };
      show();
      return el('details', { className: 'card' }, el('summary', { textContent: 'Accuracy test (with a native speaker)' }),
        el('p', { textContent: 'After they record, mark what they did:' }),
        el('div', { className: 'row' }, el('button', { textContent: 'Said correctly', onclick: () => mark(false) }),
          el('button', { textContent: 'Wrong on purpose', onclick: () => mark(true) })), score);
    }

    box.replaceChildren(scene({ bg: 'school', left: 'student', right: 'teacher', compact: true, voice: 'B' }).node, el('div', { className: 'card' },
      el('small', { className: 'dim', textContent: `${index + 1} of ${items.length}` }),
      el('div', { className: 'zh', textContent: hanzi }),
      el('div', { textContent: `${pinyin} : ${english}` }),
      tones === '33' ? el('small', { textContent: 'Two 3rd tones: the first is said as a 2nd tone.' }) : null,
      el('div', { className: 'row' }, action('play', 'Listen', { onclick: () => speak(hanzi) }), b,
        el('button', { textContent: 'Next →', onclick: () => { index = (index + 1) % items.length; drill(); } }))),
      result, el('button', { textContent: 'Reset my voice range', onclick: setup }));
  }

  const SETS = [['妈', '麻', '马', '骂', 'ma'], ['八', '拔', '把', '爸', 'ba']];
  const MARKS = { ma: ['mā', 'má', 'mǎ', 'mà'], ba: ['bā', 'bá', 'bǎ', 'bà'] };
  const LABELS = [['1st tone', 'High level'], ['2nd tone', 'Rising'], ['3rd tone', 'Dipping'], ['4th tone', 'Falling']];
  const TINTS = ['#2f80ed', '#00c288', '#ffb703', '#ff4a3b'];
  const curve = t => graph([[ideal(t), TINTS[t - 1]]]);
  let round = 0, score = 0;

  function quiz() {
    header('Tone practice', round / 10, `${Math.min(round + 1, 10)}/10`);
    if (round === 10) {
      activity(score * 2);
      if (score >= 9) confetti();
      return box.replaceChildren(el('div', { className: 'card center' }, el('h3', { textContent: `${score} of 10 correct` }),
        el('button', { className: 'main', textContent: 'Play again', onclick: () => { round = score = 0; quiz(); } })));
    }
    const set_ = SETS[Math.floor(Math.random() * 2)], answer = Math.floor(Math.random() * 4);
    let picked = false;
    const next = el('button', { className: 'main wide', textContent: 'Next', hidden: true, onclick: () => { round++; quiz(); } });
    const choices = LABELS.map(([name, hint], i) => el('button', { className: 'tone t' + (i + 1), onclick: e => {
      if (picked) return;
      picked = true;
      if (i === answer) { score++; buzz([15, 60, 30]); } else buzz(60);
      choices[answer].classList.add('good');
      if (i !== answer) e.currentTarget.classList.add('bad');
      next.hidden = false;
    } }, curve(i + 1), el('b', { textContent: `${name} (${MARKS[set_[4]][i]})` }), el('small', { textContent: hint })));
    box.replaceChildren(
      scene({ bg: 'school', left: 'student', right: 'teacher', compact: true, voice: 'B' }).node,
      el('div', { className: 'banner' }, el('p', {}, 'Listen and identify the tone:', el('b', { textContent: MARKS[set_[4]].join(' / ') }))),
      el('div', { className: 'card center' }, el('div', { className: 'zh big', textContent: set_.slice(0, 4).join(' · ') }),
        action('play', 'Play sound', { className: 'pill', onclick: () => speak(set_[answer]) })),
      el('div', { className: 'grid' }, ...choices), next);
  }

  function speakMode() {
    header('Tone practice');
    range() ? drill() : setup();
  }
  const tabs = [['listen', 'Listen', quiz], ['speak', 'Speak', speakMode]].map(([id, label, show]) =>
    el('button', { textContent: label, onclick: () => { mode = id; paint(); show(); } }));
  const paint = () => tabs.forEach((t, i) => t.setAttribute('aria-pressed', (i === 0) === (mode === 'listen')));
  paint();
  main.replaceChildren(el('div', { className: 'segment' }, ...tabs), box,
    el('p', { className: 'dim center small', textContent: 'Speaking feedback is experimental. Treat it as a hint.' }));
  quiz();
}

// Sentences: show both pitch lines, with no verdict.
export function compare(text) {
  const out = el('div');
  const b = action('mic', 'Compare pitch');
  const shape = samples => {
    const st = voiced(track(samples, 16000));
    const lo = Math.min(...st), hi = Math.max(...st);
    return st.map(v => (v - lo) / (hi - lo || 1));
  };
  b.onclick = () => recordButton(b, async samples => {
    const mineCurve = shape(samples);
    let model = [];
    try {
      model = shape(await decode(await speech(text)));
    } catch {}
    activity();
    out.replaceChildren(graph([[model, 'var(--dim)', '8 6'], [mineCurve, 'var(--accent)']]),
      el('small', { className: 'dim', textContent: model.length ? 'Dashed: model. Solid: you. Compare the shapes; this is not a score.' : 'Model audio unavailable, showing only your pitch.' }));
  }, toast);
  return el('div', {}, b, out);
}
