// Records one clip and returns 16 kHz mono samples.
let active;
export function cancelRecording() { active?.(true); }

export async function decode(blob) {
  const ctx = new AudioContext();
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(audio.duration * 16000), 16000);
  const src = off.createBufferSource();
  src.buffer = audio; src.connect(off.destination); src.start();
  return (await off.startRendering()).getChannelData(0);
}

export async function recordButton(button, onSamples, onError) {
  if (active) return active();
  const idle = [...button.childNodes];
  button.disabled = true;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { button.disabled = false; return onError('Allow microphone access in Chrome.'); }
  button.disabled = false;
  if (!button.isConnected) return stream.getTracks().forEach(t => t.stop());
  const rec = new MediaRecorder(stream), chunks = [];
  let cancelled = false;
  const timer = setTimeout(() => active?.(), 8000);
  active = cancel => { cancelled = !!cancel; active = null; clearTimeout(timer); rec.stop(); };
  rec.ondataavailable = e => chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    button.replaceChildren(...idle);
    if (cancelled) return;
    try { onSamples(await decode(new Blob(chunks, { type: rec.mimeType }))); }
    catch { onError('Could not read the recording. Try again.'); }
  };
  rec.start();
  button.textContent = '■ Tap when done';
}
