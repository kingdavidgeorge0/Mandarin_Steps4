const KEY = 'mandarin-v1';
let memory = { done: {}, pinyin: true, english: true, literal: true, theme: '' };
try { Object.assign(memory, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
export const get = () => memory;
export function set(patch) {
  Object.assign(memory, patch);
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch {}
}
export const today = () => new Date().toLocaleDateString('en-CA');
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
// A day counts once you practise something.
export function activity(xp = 0) {
  if (xp) {
    const day = memory.day?.date === today() ? memory.day.xp : 0;
    set({ xp: (memory.xp || 0) + xp, day: { date: today(), xp: day + xp } });
  }
  const s = memory.streak || { n: 0, last: '' };
  if (s.last !== today()) set({ streak: { n: s.last === yesterday() ? s.n + 1 : 1, last: today() } });
}
export const streak = () => [today(), yesterday()].includes(memory.streak?.last) ? memory.streak.n : 0;
