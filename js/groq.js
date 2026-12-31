// Optional faster path for voice chat: Groq Whisper listens, an open model on Groq replies.
// The voice you hear is still Gemini (Groq has no Mandarin voice). Free limits are small, so any failure falls back to Gemini.
const BASE = 'https://api.groq.com/openai/v1';
const STT_MODEL = 'whisper-large-v3';
const CHAT_MODEL = 'openai/gpt-oss-120b';
const KEY = 'mandarin-groq-key'; // kept apart from progress, so backups never contain it

export const getGroqKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setGroqKey = k => { k ? localStorage.setItem(KEY, k) : localStorage.removeItem(KEY); };

async function post(path, body, headers = {}) {
  const res = await fetch(BASE + path, { method: 'POST', body, signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Bearer ' + getGroqKey(), ...headers } });
  if (!res.ok) {
    throw new Error(res.status === 429 ? 'Groq free limit reached.'
      : res.status === 401 ? 'Groq key not accepted. Check it in Profile.' : `Groq error ${res.status}.`);
  }
  return res.json();
}

async function transcribe(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'audio/wav' }), 'speech.wav');
  form.append('model', STT_MODEL);
  form.append('language', 'zh');
  form.append('prompt', '以下是普通话的句子。');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  const out = await post('/audio/transcriptions', form);
  const segments = out.segments || [];
  const mean = key => segments.reduce((sum, s) => sum + (s[key] || 0), 0) / (segments.length || 1);
  // Whisper can invent words from silence, so drop clips it rates as probably empty.
  const silent = mean('no_speech_prob') > 0.6 && mean('avg_logprob') < -0.5;
  return { text: silent ? '' : (out.text || '').trim(), words: out.words || [], unsure: mean('avg_logprob') < -0.7 };
}

export async function groqConverse({ system, history, audio }) {
  const heard = await transcribe(audio);
  if (!heard.text) return { heard: '' };
  const json = await post('/chat/completions', JSON.stringify({
    model: CHAT_MODEL,
    reasoning_effort: 'low',
    include_reasoning: false,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system + ' The learner\'s words come from speech recognition. Answer with one JSON object with exactly these string keys: heardPinyin, reply, pinyin, english, better, why.' },
      ...history.map(h => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
      { role: 'user', content: heard.text }
    ]
  }), { 'Content-Type': 'application/json' });
  const r = JSON.parse(json.choices?.[0]?.message?.content || '{}');
  if (!r.reply) throw new Error('Groq gave no reply.');
  return { ...r, heard: heard.text, words: heard.words, unsure: heard.unsure };
}
