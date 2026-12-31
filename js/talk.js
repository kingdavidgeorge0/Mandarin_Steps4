import { get, set, activity } from './storage.js';
import { speak, stopAudio, unlockAudio, toast } from './audio.js';
import { el, icon, action, header, buzz, confetti, waveform } from './ui.js';
import { face as maoFace } from './avatar.js';
import { scene, CAST, P } from './scene.js';
import { decode } from './record.js';
import { converse } from './gemini.js';

let stream, recorder, visit = 0;

export function stopTalk() {
  visit++;
  if (recorder?.state === 'recording') recorder.stop();
  stream?.getTracks().forEach(t => t.stop());
  stream = recorder = null;
}

function wavBase64(pcm) {
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Promise(done => {
    const r = new FileReader();
    r.onload = () => done(r.result.split(',')[1]);
    r.readAsDataURL(new Blob([v]));
  });
}

// A tutor message: pinyin above characters, English hidden until asked for.
function tutor(zh, pinyin, english, who) {
  const en = el('div', { className: 'dim', textContent: english, hidden: true });
  return el('div', { className: 'turn' }, maoFace('mini'), el('div', { className: 'bubble' },
    el('div', { className: 'line' },
      el('div', {}, el('div', { textContent: pinyin }), el('div', { className: 'han', textContent: zh })),
      el('button', { className: 'round', ariaLabel: 'Play', onclick: () => speak(zh, false, false, who) }, icon('speaker'))),
    el('div', { className: 'row' },
      action('translate', 'Translate', { className: 'link', onclick: () => (en.hidden = !en.hidden) }),
      action('slow', 'Slow', { className: 'link', onclick: () => speak(zh, true, false, who) })),
    en));
}

export function talkView(lesson, main) {
  const mine = ++visit;
  header(lesson ? `${lesson.title} · ${lesson.zh}` : 'Free conversation');
  const history = [];
  // Role-play uses the lesson's two characters; free talk is with Mao Mao.
  const [a, b, bg] = lesson ? CAST[lesson.id] : ['david', 'mao', 'park'];
  const stage = scene({ bg, left: a, right: b, compact: true, voice: 'B' });
  const who = lesson ? { voice: P[b][5], male: P[b][6] } : undefined;
  const face = { set: s => { stage.light(s === 'listening' ? 'A' : null); stage.mao?.set(s); } };
  const status = el('p', { className: 'status', textContent: 'Hold the mic and speak' });
  const log = el('div', { className: 'log' });
  const mic = el('button', { className: 'hold', ariaLabel: 'Hold to speak' }, icon('mic'));
  const input = el('input', { placeholder: 'Type a message', ariaLabel: 'Type a message' });
  const form = el('form', { className: 'row', hidden: true }, input, el('button', { className: 'main', textContent: 'Send' }));
  const state = el('span', { className: 'state', textContent: 'Ready' });
  const setState = face.set;
  face.set = s => { setState(s); state.textContent = { idle: 'Ready', listening: 'Listening', thinking: 'Thinking', cheer: 'Well done!' }[s]; };
  const waves = [0, 1].map(() => el('div', { className: 'micwave' }, ...Array.from({ length: 9 }, () => el('i'))));
  let meter, meterCtx;
  const stopMeter = () => {
    cancelAnimationFrame(meter);
    meterCtx?.close(); meterCtx = null;
    waves.forEach(w => [...w.children].forEach(b => (b.style.height = '')));
  };
  function startMeter(source) {
    meterCtx = new AudioContext();
    const analyser = meterCtx.createAnalyser();
    analyser.fftSize = 256;
    meterCtx.createMediaStreamSource(source).connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const draw = () => {
      if (mine !== visit) return stopMeter();
      analyser.getByteFrequencyData(data);
      waves.forEach((w, side) => [...w.children].forEach((b, i) => (b.style.height = `${4 + data[2 + (side ? i : 8 - i) * 3] / 6}px`)));
      meter = requestAnimationFrame(draw);
    };
    draw();
  }

  // Your recording, with its sound shape. Colour shows whether a fix was suggested.
  function heardCard(samples, url, fixed) {
    return el('div', { className: 'feedback ' + (fixed ? 'work' : 'good') },
      el('b', { textContent: fixed ? 'Almost! See the tip below' : 'Great, no corrections ✨' }),
      el('div', { className: 'line' },
        el('button', { className: 'round', ariaLabel: 'Play my recording', onclick: () => { stopAudio(); new Audio(url).play(); } }, icon('play')),
        waveform(samples)));
  }
  // Tap a word to hear how you said it (Groq sends the timing of each word).
  function wordChips(samples, words) {
    let ctx;
    const play = w => {
      stopAudio();
      ctx?.close();
      ctx = new AudioContext();
      const buffer = ctx.createBuffer(1, samples.length, 16000);
      buffer.getChannelData(0).set(samples);
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.connect(ctx.destination);
      const from = Math.max(0, w.start - 0.05);
      src.start(0, from, w.end + 0.1 - from);
    };
    return el('div', { className: 'row' }, ...words.map(w => el('button', { className: 'han', textContent: w.word, onclick: () => play(w) })));
  }
  let busy = false, holding = false, started = 0, startY = 0, cancelled = false, hints = 0;

  if (!lesson) {
    const opener = '你好！今天怎么样？';
    history.push({ role: 'user', text: '(start)' }, { role: 'model', text: opener });
    log.append(tutor(opener, 'Nǐ hǎo! Jīntiān zěnmeyàng?', 'Hello! How is today going?'));
  }

  const hint = () => {
    const starters = [['我很好，你呢？', 'Wǒ hěn hǎo, nǐ ne?', "I'm good, and you?"], ['请再说一遍。', 'Qǐng zài shuō yí biàn.', 'Please say that again.'], ['我不懂。', 'Wǒ bù dǒng.', "I don't understand."]];
    const mineLines = lesson?.lines.filter(x => x.speaker === 'A').map(x => [x.words.map(w => w.h).join(''), x.pinyin, x.english]);
    const list = mineLines || starters;
    const [zh, py, en] = list[hints++ % list.length];
    log.append(el('div', { className: 'fix' }, el('small', { textContent: 'You could say' }), el('div', { textContent: py }),
      el('div', { className: 'han', textContent: zh }), el('small', { className: 'dim', textContent: en })));
    log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
  };

  const idle = () => {
    stopMeter();
    face.set('idle'); mic.classList.remove('down', 'cancel');
    status.textContent = 'Hold the mic and speak';
  };

  async function send(payload, clipData) {
    busy = true; mic.disabled = true; face.set('thinking'); status.textContent = 'Thinking…';
    const pending = el('div', { className: 'bubble me' }, payload.text || el('span', { className: 'dots', ariaLabel: 'Sending' }, el('i'), el('i'), el('i')));
    log.append(pending);
    log.scrollTo({ top: log.scrollHeight });
    try {
      const r = await converse({ lessonId: lesson?.id, history, ...payload });
      if (mine !== visit) return;
      if (!r.heard && payload.audio) { pending.remove(); return toast('I did not hear anything. Try again.'); }
      if (r.notice) toast(r.notice);
      activity(5);
      const said = r.heard || payload.text;
      pending.replaceChildren(el('div', { textContent: r.heardPinyin || '' }), el('div', { className: 'han', textContent: said }));
      history.push({ role: 'user', text: said }, { role: 'model', text: r.reply });
      if (clipData) log.append(heardCard(clipData.samples, clipData.url, !!r.better));
      if (r.unsure) log.append(el('small', { className: 'dim', textContent: 'I may have misheard you. Check the words above.' }));
      if (clipData && r.words?.length) log.append(wordChips(clipData.samples, r.words));
      if (clipData && !r.better && !r.unsure) confetti();
      if (r.better) {
        set({ mistakes: [...(get().mistakes || []), { said, better: r.better, why: r.why }].slice(-100) });
        log.append(el('div', { className: 'fix' }, el('b', { textContent: 'Try: ' + r.better }), el('div', { textContent: r.why })));
      }
      const reply = tutor(r.reply, r.pinyin, r.english, who);
      log.append(reply);
      log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
      speak(r.reply, false, false, who);
    } catch (e) {
      pending.remove();
      if (mine === visit) toast(e.message);
    } finally {
      busy = false; mic.disabled = false; idle();
    }
  }

  async function press() {
    if (busy || holding) return;
    holding = true; cancelled = false;
    unlockAudio(); stopAudio();
    mic.classList.add('down'); status.textContent = 'Getting ready…';
    if (!stream?.active) {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { holding = false; idle(); return toast('Allow microphone access in Chrome.'); }
      // Left the screen while the permission box was open.
      if (mine !== visit) return stream.getTracks().forEach(t => t.stop());
    }
    if (!holding) { idle(); status.textContent = 'Keep holding while you speak'; return; }
    const chunks = [];
    const rec = (recorder = new MediaRecorder(stream));
    rec.ondataavailable = e => chunks.push(e.data);
    const limit = setTimeout(release, 20000);
    rec.onstop = async () => {
      clearTimeout(limit);
      if (mine !== visit) return;
      if (cancelled) return idle();
      if (Date.now() - started < 400) { idle(); status.textContent = 'Keep holding while you speak'; return; }
      busy = true;
      stopMeter();
      try {
        const blob = new Blob(chunks, { type: rec.mimeType });
        const samples = await decode(blob);
        await send({ audio: await wavBase64(samples) }, { samples, url: URL.createObjectURL(blob) });
      }
      catch { busy = false; idle(); toast('Could not read the recording. Try again.'); }
    };
    rec.start();
    started = Date.now();
    face.set('listening');
    startMeter(stream);
    status.textContent = 'Release to send, slide up to cancel';
    buzz([30, 40, 15]);
  }

  function release() {
    if (!holding) return;
    holding = false;
    if (recorder?.state === 'recording') recorder.stop();
  }

  mic.onpointerdown = e => { e.preventDefault(); startY = e.clientY; mic.setPointerCapture(e.pointerId); press(); };
  mic.onpointermove = e => {
    if (!holding) return;
    cancelled = startY - e.clientY > 70;
    mic.classList.toggle('cancel', cancelled);
    status.textContent = cancelled ? 'Release to cancel' : 'Release to send, slide up to cancel';
  };
  mic.onpointerup = release;
  mic.onpointercancel = () => { cancelled = true; release(); };
  mic.oncontextmenu = e => e.preventDefault();
  mic.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } };
  mic.onkeyup = e => { if (e.key === ' ' || e.key === 'Enter') release(); };
  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy || holding) return;
    input.value = '';
    send({ text });
  };

  const side = (name, label, onclick) => el('button', { className: 'side', onclick }, icon(name), label);
  main.replaceChildren(el('div', { className: 'tutorbar' }, el('b', { textContent: 'Mao Mao • AI Tutor' }), state), stage.node, log,
    el('div', { className: 'dock' }, status, form,
      el('div', { className: 'controls' }, side('hint', 'Hint', hint), waves[0], mic, waves[1],
        side('keys', 'Keyboard', () => { form.hidden = !form.hidden; if (!form.hidden) input.focus(); }))));
}
