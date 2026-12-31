// Talks to Gemini straight from the phone. The key stays in this browser only.
import { data } from './data.js';
import { getGroqKey, groqConverse } from './groq.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TTS_MODEL = 'gemini-3.1-flash-tts-preview';
const CHAT_MODEL = 'gemini-3.1-flash-lite';
const VOICE = 'Kore';
const KEY = 'mandarin-key'; // kept apart from progress, so backups never contain it

export const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setKey = k => { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); };

const call = (model, body, timeout) => fetch(`${BASE}/${model}:generateContent`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(timeout)
});

function header(length, rate) {
  const v = new DataView(new ArrayBuffer(44));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + length, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, length, true);
  return v.buffer;
}

// ---------- Voice, with clips saved on the phone ----------
let dbPromise;
const db = () => (dbPromise ||= new Promise((resolve, reject) => {
  const r = indexedDB.open('mandarin-clips', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('clips');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
}));
const store = async (mode, run) => {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('clips', mode), r = run(t.objectStore('clips'));
    t.oncomplete = () => resolve(r.result);
    t.onerror = t.onabort = () => reject(t.error);
  });
};

const DEFAULT_STYLE = 'Read aloud in natural, clear Mandarin: ';
const TEACHER = 'You are a warm, cheerful kindergarten teacher. Speak slowly and clearly, with a short pause between sentences. Say the Chinese in standard Mandarin. Read exactly this: ';
const keyOf = (text, style, voice = VOICE) => [TTS_MODEL, voice, style, text].join('|');
const saved = (text, style, voice) => store('readonly', s => s.get(keyOf(text, style, voice))).catch(() => undefined);
const pending = new Map();

async function tts(text, style, voice = VOICE) {
  if (!getKey()) { const e = new Error('Add your Gemini key in Profile.'); e.status = 503; throw e; }
    const res = await call(TTS_MODEL, {

        contents: [{ parts: [{ text: style + text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
        }
    }, 30000);
    if (!res.ok) {
      const e = new Error(res.status === 429 ? 'Free voice limit reached. Try again later.'
        : `Gemini error ${res.status}. Check your key in Profile.`);
      e.status = res.status;
      throw e;
    }
    const json = await res.json();
    const part = json.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!part) throw new Error('Gemini returned no audio.');
    const data = Uint8Array.from(atob(part.inlineData.data), c => c.charCodeAt(0));
    if (String.fromCharCode(...data.subarray(0, 4)) === 'RIFF') return new Blob([data], { type: 'audio/wav' });
    const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1]) || 24000;
    return new Blob([header(data.length, rate), data], { type: 'audio/wav' });
}

export async function speech(text, style = DEFAULT_STYLE, voice) {
  const hit = await saved(text, style, voice);
  if (hit) return hit;
  const id = keyOf(text, style, voice);
  if (!pending.has(id)) {
    pending.set(id, tts(text, style, voice)
      // A full phone should not stop the sound from playing.
      .then(async blob => { await store('readwrite', s => s.put(blob, id)).catch(() => {}); return blob; })
      .finally(() => pending.delete(id)));
  }
  return pending.get(id);
}

const lessonText = p => p.parts.map(x => x[1]).join(' ');
export const teacherSpeech = p => speech(lessonText(p), TEACHER);

// ---------- Screen-off track: saved teacher clips joined into one long sound ----------
let preparing = false, wanted = 0, problem = '';
// Make missing clips one at a time, slowly enough for a free key.
async function prepare() {
  if (preparing || !getKey()) return;
  preparing = true;
  problem = '';
  let limited = 0;
  try {
    const { phrases } = await data();
    for (let i = 0; i < wanted; i++) {
      if (await saved(lessonText(phrases[i]), TEACHER)) continue;
      try { await teacherSpeech(phrases[i]); limited = 0; }
      catch (e) {
        problem = e.message;
        if (e.status !== 429 || ++limited > 2) break;
        await new Promise(r => setTimeout(r, 65000));
        i--;
      }
    }
  } finally { preparing = false; }
}
export const stopPreparing = () => { wanted = 0; };

async function readyClips(size) {
  const { phrases } = await data();
  const clips = await Promise.all(phrases.slice(0, size).map(p => saved(lessonText(p), TEACHER)));
  return clips.map((blob, i) => ({ blob, i })).filter(c => c.blob);
}

export async function trackStatus(size) {
  if (!getKey()) throw new Error('Add your Gemini key in Profile first.');
  wanted = size;
  prepare();
  return { ready: (await readyClips(size)).length, size, preparing, problem };
}

async function pcmOf(blob) {
  const b = await blob.arrayBuffer(), v = new DataView(b);
  let at = 12;
  while (at + 8 <= b.byteLength) {
    const size = v.getUint32(at + 4, true);
    if (String.fromCharCode(...new Uint8Array(b, at, 4)) === 'data') return new Uint8Array(b, at + 8, Math.min(size, b.byteLength - at - 8));
    at += 8 + size + (size % 2);
  }
  return new Uint8Array(0);
}

const RATE = 24000 * 2; // bytes per second: 24 kHz, 16-bit, mono
export async function buildTrack(size, gap) {
  const chunks = [], marks = [];
  let length = 0;
  for (const { blob, i } of await readyClips(size)) {
    marks.push({ i, at: length / RATE });
    for (const c of [await pcmOf(blob), new Uint8Array(gap * RATE)]) { chunks.push(c); length += c.length; }
  }
  return { marks, blob: new Blob([header(length, 24000), ...chunks], { type: 'audio/wav' }) };
}

// ---------- Conversation ----------
function system(lesson) {
  const base = 'You are Mao Mao (毛毛), a cheerful red panda and patient Mandarin conversation partner. The learner is at level ' + (lesson?.level || 1) + ' of 6, so match that difficulty. ' +
    'Reply in short spoken Mandarin (simplified characters), one or two sentences, and keep the talk going with an easy question. ' +
    'Fields: heard = exactly what the learner said, without fixing their mistakes (empty if you hear no speech); ' +
    'heardPinyin = pinyin for heard; reply = your Mandarin reply; pinyin and english = for reply; ' +
    'better = a corrected Mandarin version of the learner\'s sentence with pinyin, or empty if it was fine; ' +
    'why = one short English explanation of the correction, or empty. ' +
    'If the learner speaks English, show in better how to say it in Mandarin. ' +
    'Do not comment on tones or pronunciation.';
  if (!lesson) return base + ' Chat freely about everyday things.';
  const script = lesson.lines.map(l => l.speaker + ': ' + l.words.map(w => w.h).join('')).join('\n');
  return base + ` Role-play this scene: ${lesson.scene} The learner plays A and you play B. Stay close to this script:\n${script}`;
}

// Speech in, reply and correction out, in one request.
async function request({ system, history, audio, text }) {
  const parts = audio
    ? [{ inlineData: { mimeType: 'audio/wav', data: audio } }]
    : [{ text }];
  const str = { type: 'STRING' };
  const res = await call(CHAT_MODEL, {

      systemInstruction: { parts: [{ text: system }] },
      contents: [
        ...history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
        { role: 'user', parts }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { heard: str, heardPinyin: str, reply: str, pinyin: str, english: str, better: str, why: str },
          required: ['heard', 'heardPinyin', 'reply', 'pinyin', 'english', 'better', 'why']
        }
      }
  }, 45000);
  if (!res.ok) {
    const e = new Error(res.status === 429 ? 'Free limit reached. Wait a minute and try again.'
      : `Gemini error ${res.status}. Check your key in Profile.`);
    e.status = res.status;
    throw e;
  }
  const json = await res.json();
  const out = json.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
  if (!out) throw new Error('No reply. Try again.');
  return JSON.parse(out);
}

export async function converse({ lessonId, history = [], audio, text }) {
  if (!getKey()) throw new Error('Add your Gemini key in Profile first.');
  const { lessons } = await data();
  const ask = { system: system(lessons.find(l => l.id === lessonId)), history: history.slice(-8), audio, text };
  if (!audio || !getGroqKey()) return request(ask);
  try { return await groqConverse(ask); }
  catch (e) { return { ...await request(ask), notice: `${e.message} Used Gemini instead.` }; }
}
