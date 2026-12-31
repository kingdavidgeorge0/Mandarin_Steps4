// Pitch tracking and tone matching. Experimental: compares pitch shape only.
export function track(samples, rate) {
  const size = Math.round(rate * 0.04), hop = Math.round(rate * 0.01);
  const min = Math.floor(rate / 450), max = Math.ceil(rate / 70);
  const frames = [];
  for (let s = 0; s + size + max < samples.length; s += hop) {
    let energy = 0;
    for (let i = 0; i < size; i++) energy += samples[s + i] ** 2;
    const rms = Math.sqrt(energy / size);
    const corr = [];
    let best = 0;
    for (let lag = min; lag <= max; lag++) {
      let a = 0, b = 0;
      for (let i = 0; i < size; i++) { a += samples[s + i] * samples[s + i + lag]; b += samples[s + i + lag] ** 2; }
      corr[lag] = a / (Math.sqrt(energy * b) || 1);
      best = Math.max(best, corr[lag]);
    }
    // First strong peak, to avoid jumping an octave down.
    let lag = min + 1;
    while (lag < max && !(corr[lag] >= best * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1])) lag++;
    frames.push({ rms, st: best > 0.75 && lag < max ? 12 * Math.log2(rate / lag / 100) : null });
  }
  const loud = Math.max(0, ...frames.map(f => f.rms));
  frames.forEach(f => { if (f.rms < Math.max(0.01, loud * 0.12)) f.st = null; });
  return frames;
}

export const voiced = frames => frames.map(f => f.st).filter(v => v !== null);

export function resample(a, n = 20) {
  return Array.from({ length: n }, (_, i) => {
    const x = (i * (a.length - 1)) / (n - 1), j = Math.floor(x);
    return a[j] + ((a[j + 1] ?? a[j]) - a[j]) * (x - j);
  });
}

// Shapes on the 1 (low) to 5 (high) scale.
const SHAPES = { 1: [[5, 5]], 2: [[3, 5]], 3: [[2, 1, 4], [2.2, 1, 1.2]], 4: [[5, 1]] };
export const ideal = tone => resample(SHAPES[tone][0]).map(v => (v - 1) / 4);

// range = the learner's own low and high pitch, in semitones.
export function judge(st, expected, range) {
  if (st.length < 10) return { verdict: 'unsure', curve: [] };
  const trim = Math.floor(st.length * 0.08);
  const curve = resample(st.slice(trim, st.length - trim)).map(v => (v - range.lo) / Math.max(6, range.hi - range.lo));
  const score = Object.entries(SHAPES).map(([tone, shapes]) => ({
    tone: +tone,
    d: Math.min(...shapes.map(s => {
      const t = resample(s).map(v => (v - 1) / 4);
      return Math.sqrt(t.reduce((sum, v, i) => sum + (v - curve[i]) ** 2, 0) / t.length);
    }))
  })).sort((a, b) => a.d - b.d);
  const sure = score[0].d < 0.28 && score[1].d - score[0].d > 0.07;
  return { verdict: !sure ? 'unsure' : score[0].tone === expected ? 'right' : 'wrong', heard: score[0].tone, curve };
}

// Two syllables: cut at the quietest point in the middle of the sound.
export function splitTwo(frames) {
  const first = frames.findIndex(f => f.st !== null);
  let last = frames.length - 1;
  while (last > first && frames[last].st === null) last--;
  if (first < 0) return [[], []];
  const a = first + Math.floor((last - first) * 0.3), b = first + Math.ceil((last - first) * 0.7);
  let cut = a;
  const weight = f => (f.st === null ? 0 : f.rms);
  for (let i = a; i <= b; i++) if (weight(frames[i]) < weight(frames[cut])) cut = i;
  return [voiced(frames.slice(first, cut)), voiced(frames.slice(cut, last + 1))];
}
