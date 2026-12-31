import { getKey, speech, teacherSpeech } from './gemini.js';
import { data } from './data.js';
// One place for all speech. speak() resolves when the sound has finished.
let ctx, analyser, current, ticket = 0, pauseUntil = 0, finish;
const cache = new Map();
const listeners = new Set();
export const onVoice = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = level => listeners.forEach(fn => fn(level));

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => (t.hidden = true), 4000);
}

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
addEventListener('pointerdown', unlockAudio, { once: true });

export function stopAudio() {
  ticket++;
  current?.pause();
  window.speechSynthesis?.cancel();
  finish?.();
}

function play(start) {
  return new Promise(resolve => {
    let frame;
    const done = () => { cancelAnimationFrame(frame); clearTimeout(guard); finish = null; emit(0); resolve(); };
    const guard = setTimeout(done, 20000);
    finish = done;
    const meter = level => { emit(level()); frame = requestAnimationFrame(() => meter(level)); };
    start(done, meter);
  });
}

function device(text, slow, lang = 'zh-CN', who) {
  if (!window.speechSynthesis) { toast('This browser has no built-in voice.'); return Promise.resolve(); }
  return play((done, meter) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = slow ? 0.6 : 0.9;
    if (who) { // two phone voices if it has them, and a pitch difference either way
      const zh = speechSynthesis.getVoices().filter(v => /^zh[-_]CN/i.test(v.lang));
      if (zh.length > 1) u.voice = zh[who.male ? 1 : 0];
      u.pitch = who.male ? 0.75 : 1.25;
    }
    u.onend = u.onerror = done;
    speechSynthesis.speak(u);
    // The phone voice gives no sound data, so the mouth is animated by rhythm.
    meter(() => 0.25 + 0.35 * Math.abs(Math.sin(performance.now() / 90)));
  });
}

// Read mixed-language lines one after another with the phone's voices.
async function deviceParts(parts, mine) {
  for (let i = 0; i < parts.length && mine === ticket; i++) {
    const [lang, text] = parts[i];
    await device(text, lang === 'zh-CN' && i > 2, lang);
    if (mine === ticket) await new Promise(r => setTimeout(r, 350));
  }
}

async function clip(id, make) {
  if (!cache.has(id)) {
    try { cache.set(id, URL.createObjectURL(await make())); }
    catch (e) {
      if (e.status === 429) pauseUntil = Date.now() + 10 * 60e3;
      throw e;
    }
  }
  return cache.get(id);
}
const teacherClip = index => clip('teach:' + index, async () => teacherSpeech((await data()).phrases[index]));
export const preload = index => getKey() && teacherClip(index).catch(() => {});

async function playClip(id, load, slow, fallback, phoneOnly) {
  stopAudio();
  const mine = ticket;
  if (phoneOnly || !getKey() || (Date.now() < pauseUntil && !cache.has(id))) return fallback(mine);
  try {
    const src = await load();
    if (mine !== ticket) return;
    unlockAudio();
    const audio = (current = new Audio(src));
    audio.preservesPitch = true;
    audio.playbackRate = slow ? 0.7 : 1;
    if (ctx.state === 'running') ctx.createMediaElementSource(audio).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const done = play((end, meter) => {
      audio.onended = audio.onerror = end;
      meter(() => {
        analyser.getByteTimeDomainData(data);
        return Math.min(1, Math.sqrt(data.reduce((s, v) => s + (v - 128) ** 2, 0) / data.length) / 30);
      });
    });
    await audio.play();
    return done;
  } catch (e) {
    if (mine !== ticket) return;
    finish?.();
    toast(e.message + ' Using phone voice.');
    return fallback(mine);
  }
}

export const speak = (text, slow, phoneOnly, who) => {
  const id = `say:${who?.voice || ''}:${text}`;
  return playClip(id, () => clip(id, () => speech(text, undefined, who?.voice)), slow, () => device(text, slow, 'zh-CN', who), phoneOnly);
};
export const teach = (index, parts, phoneOnly) =>
  playClip('teach:' + index, () => teacherClip(index), false, mine => deviceParts(parts, mine), phoneOnly);
