import { get, set, activity } from './storage.js';
import { speak, teach, preload, stopAudio, unlockAudio, toast } from './audio.js';
import { el } from './ui.js';
import { scene } from './scene.js';
import { data } from './data.js';
import { trackStatus, buildTrack, stopPreparing } from './gemini.js';

let run = 0, lock, player, trackUrl;
function stopPlayer() {
  if (!player) return;
  player.pause();
  player = null;
  stopPreparing();
  URL.revokeObjectURL(trackUrl);
  if (navigator.mediaSession) navigator.mediaSession.metadata = null;
}
export function stopListen() { run++; stopPlayer(); lock?.release().catch(() => {}); lock = null; }

const wait = ms => new Promise(r => setTimeout(r, ms));

export async function listenView(main) {
  const mine = ++run;
  let phrases;
  try { phrases = (await data()).phrases; } catch { return toast('Could not load phrases.'); }
  if (mine !== run) return;
  const opts = { size: 10, grow: true, natural: true, turn: true, ...get().listen };
  const save = patch => set({ listen: Object.assign(opts, patch) });
  let index = 0, playing = false, session = 0;

  const view = scene({ bg: 'school', left: 'student', right: 'teacher', voice: 'B' });
  const face = { set: s => view.light(s === 'listening' ? 'A' : s === 'speaking' ? 'B' : null) };
  const zh = el('div', { className: 'zh big' }), py = el('div'), en = el('div', { className: 'dim' });
  const count = el('p', { className: 'status' });
  const show = () => {
    const p = phrases[index];
    zh.textContent = p.h; py.textContent = p.p;
    en.textContent = p.m + (p.slang ? ' (slang or casual)' : '');
    count.textContent = `${index + 1} of ${opts.size}`;
  };

  async function loop() {
    const id = ++session;
    const live = () => playing && id === session && mine === run;
    while (live()) {
      show();
      const p = phrases[index];
      await teach(index, p.parts, !opts.natural);
      if (!live()) return;
      if (opts.turn) {
        const label = count.textContent;
        count.textContent = 'Your turn, say it out loud';
        face.set('listening');
        await wait(3500);
        face.set('idle');
        if (!live()) return;
        count.textContent = label;
        await speak(p.h, false, !opts.natural);
      }
      if (live()) await wait(900);
      if (!live()) return;
      if (++index >= opts.size) {
        index = 0;
        activity(10);
        if (opts.grow && opts.size < 100) { save({ size: opts.size + 10 }); size.value = opts.size; toast(`Round done. Now ${opts.size} phrases.`); }
      }
    }
  }

  const button = el('button', { className: 'main wide', textContent: 'Start listening' });
  const setPlaying = async on => {
    playing = on;
    button.textContent = on ? 'Pause' : 'Start listening';
    if (on) {
      unlockAudio(); loop();
      // Fetch the next clip early so there is less waiting.
      if (opts.natural) preload((index + 1) % opts.size);
      try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    } else { session++; stopAudio(); face.set('idle'); lock?.release().catch(() => {}); }
  };
  button.onclick = () => { if (player) stopOff(); setPlaying(!playing); };
  const skip = step => () => {
    index = (index + step + opts.size) % opts.size;
    stopAudio(); show();
    if (playing) loop();
  };
  const size = el('select', { ariaLabel: 'Number of phrases' },
    ...Array.from({ length: 10 }, (_, i) => el('option', { value: (i + 1) * 10, textContent: `${(i + 1) * 10} phrases` })));
  size.value = opts.size;
  size.onchange = () => { save({ size: +size.value }); index = 0; skip(0)(); };
  const check = (key, label) => {
    const box = el('input', { type: 'checkbox', checked: opts[key], onchange: () => save({ [key]: box.checked }) });
    return el('label', { className: 'option' }, box, label);
  };
  // Screen-off mode: one normal audio file, so Android treats it like music.
  const note = el('p', { className: 'dim small', textContent: 'Plays with the screen off. Uses saved Gemini teacher clips.' });
  const slot = el('div');
  const offButton = el('button', { className: 'wide', textContent: 'Start screen-off mode' });
  const stopOff = () => {
    stopPlayer(); slot.replaceChildren(); face.set('idle');
    offButton.textContent = 'Start screen-off mode'; offButton.disabled = false;
  };

  async function startOff() {
    setPlaying(false);
    const id = session;
    const live = () => id === session && mine === run;
    offButton.disabled = true;
    const audio = (player = el('audio', { controls: true, preload: 'auto' }));
    audio.style.width = '100%';
    // Started by your tap, so later plays are allowed.
    audio.src = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQIAAAAAAA==';
    audio.play().catch(() => {});
    let marks = [];

    async function load() {
      const size = opts.size, gap = opts.turn ? 4 : 1;
      for (;;) {
        const s = await trackStatus(size);
        if (!live() || player !== audio) return false;
        note.textContent = `${s.ready} of ${s.size} phrases ready.` + (s.ready < s.size && s.preparing ? ' Preparing more.' : '');
        // Start once a few are ready; the rest join on the next round.
        if (s.ready >= Math.min(3, s.size) || (s.ready && !s.preparing)) {
          const track = await buildTrack(size, gap);
          if (!live() || player !== audio) return false;
          marks = track.marks;
          URL.revokeObjectURL(trackUrl);
          audio.src = trackUrl = URL.createObjectURL(track.blob);
          return true;
        }
        if (!s.preparing) throw new Error(s.problem || 'No teacher clips could be made.');
        await wait(4000);
      }
    }
    const play = async () => {
      try { if (await load()) await audio.play().catch(() => { note.textContent += ' Tap play below.'; }); }
      catch (e) { toast(e.message); stopOff(); }
    };

    audio.ontimeupdate = () => {
      const mark = [...marks].reverse().find(m => audio.currentTime >= m.at);
      if (mark && mark.i !== index && audio.duration > 1) { index = mark.i; show(); }
    };
    audio.onplay = () => face.set('speaking');
    audio.onpause = () => face.set('idle');
    audio.onended = () => {
      if (audio.duration < 1) return;
      activity(10);
      if (opts.grow && opts.size < 100) { save({ size: opts.size + 10 }); size.value = opts.size; }
      play();
    };
    if (navigator.mediaSession) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: 'Endless listening', artist: 'Mao Mao', album: 'Mandarin Steps' });
      navigator.mediaSession.setActionHandler('play', () => player?.play());
      navigator.mediaSession.setActionHandler('pause', () => player?.pause());
    }
    slot.replaceChildren(audio);
    note.textContent = 'Preparing the first phrases. This can take a minute.';
    offButton.textContent = 'Stop screen-off mode'; offButton.disabled = false;
    play();
  }
  offButton.onclick = () => (player ? (session++, stopOff()) : startOff());
  const offCard = el('div', { className: 'card' }, el('h3', { textContent: 'Screen-off mode' }), note, offButton, slot);

  view.talk.append(el('div', { className: 'bubble mid' }, zh, py, en));
  show();
  main.replaceChildren(view.node, count,
    el('div', { className: 'row center' }, el('button', { textContent: 'Previous', onclick: skip(-1) }), el('button', { textContent: 'Next', onclick: skip(1) })),
    button, offCard,
    el('div', { className: 'card' }, size,
      check('natural', 'Natural teacher voice (Gemini, free limit applies)'),
      check('turn', 'Give me time to repeat'),
      check('grow', 'Add 10 phrases after each round')),
    el('p', { className: 'dim', textContent: 'The normal mode needs this screen open. Use screen-off mode to lock your phone.' }));
}
