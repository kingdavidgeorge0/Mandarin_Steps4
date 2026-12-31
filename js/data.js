// All lesson content, loaded once.
let pending;
export function data() {
  return (pending ||= fetch('data.json').then(r => { if (!r.ok) throw new Error('Could not load lessons.'); return r.json(); })
    .then(d => {
      // The teacher's lines, split by language so the phone voice can read them too.
      const OPENERS = ['In English we say', 'Listen. In English we say', 'Here is a new one. In English we say', "Let's learn this together. In English we say", 'Ready? In English we say'];
      const PRAISE = ['Now you try!', 'Can you say it?', 'Your turn!', 'Say it with me!'];
      d.phrases.forEach((p, i) => {
        p.parts = [['en-US', `${OPENERS[i % OPENERS.length]}: ${p.m}.`], ['en-US', 'In Chinese, we say:'],
          ['zh-CN', `${p.h}。`], ['en-US', 'One more time, slowly.'], ['zh-CN', `${p.h}。`], ['en-US', PRAISE[i % PRAISE.length]]];
      });
      return d;
    }).catch(e => { pending = null; throw e; }));
}
