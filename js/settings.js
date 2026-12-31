import { el } from './ui.js';
import { get, set } from './storage.js';
import { getKey, setKey } from './gemini.js';
import { getGroqKey, setGroqKey } from './groq.js';
import { toast } from './audio.js';

// Shown on the home screen until a key is saved.
export const keyPrompt = () => getKey() ? [] : [el('button', { className: 'card', onclick: () => { location.hash = 'profile'; } },
  el('b', { textContent: 'Add your Gemini key' }), el('div', { className: 'dim', textContent: 'Needed for voice chat and the natural voice. Tap to set up.' }))];

export function keyCard() {
  const card = el('div', { className: 'card' });
  const draw = () => {
    if (getKey()) {
      return card.replaceChildren(el('h3', { textContent: 'Gemini key saved on this phone' }),
        el('button', { className: 'wide', textContent: 'Remove key', onclick: () => { setKey(''); draw(); } }));
    }
    const input = el('input', { type: 'password', placeholder: 'Paste your Gemini key', ariaLabel: 'Gemini key', autocomplete: 'off' });
    input.style.width = '100%';
    card.replaceChildren(el('h3', { textContent: 'Add your Gemini key' }),
      el('p', { className: 'dim', textContent: 'It stays in this browser and is sent only to Google.' }),
      el('form', { onsubmit: e => {
        e.preventDefault();
        const key = input.value.trim();
        if (!key) return toast('Paste your key first.');
        try { setKey(key); } catch { return toast('This browser will not save it. Turn off private mode.'); }
        navigator.storage?.persist?.();
        draw();
        toast('Key saved.');
      } }, input, el('button', { className: 'main wide', textContent: 'Save key' })),
      el('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener', textContent: 'Get a key from Google AI Studio' }));
  };
  draw();
  return card;
}

export function groqCard() {
  const card = el('div', { className: 'card' });
  const draw = () => {
    const title = el('h3', { textContent: getGroqKey() ? 'Groq listening is on' : 'Faster listening (optional)' });
    if (getGroqKey()) {
      return card.replaceChildren(title, el('button', { className: 'wide', textContent: 'Remove Groq key', onclick: () => { setGroqKey(''); draw(); } }));
    }
    const input = el('input', { type: 'password', placeholder: 'Paste your Groq key', ariaLabel: 'Groq key', autocomplete: 'off' });
    input.style.width = '100%';
    card.replaceChildren(title,
      el('p', { className: 'dim', textContent: 'Uses Whisper to hear you in voice chat. Your recordings then go to Groq. You still need the Gemini key for the voice.' }),
      el('form', { onsubmit: e => {
        e.preventDefault();
        const key = input.value.trim();
        if (!key) return toast('Paste your key first.');
        try { setGroqKey(key); } catch { return toast('This browser will not save it. Turn off private mode.'); }
        draw();
        toast('Key saved.');
      } }, input, el('button', { className: 'main wide', textContent: 'Save Groq key' })),
      el('a', { href: 'https://console.groq.com/keys', target: '_blank', rel: 'noopener', textContent: 'Get a free Groq key' }));
  };
  draw();
  return card;
}

export function backupCard() {
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  file.onchange = async () => {
    try {
      const saved = JSON.parse(await file.files[0].text());
      if (!saved || typeof saved.done !== 'object') throw new Error();
      set(saved);
      location.reload();
    } catch { toast('That is not a Mandarin Steps backup.'); }
  };
  const download = () => {
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(get())], { type: 'application/json' })), download: 'mandarin-backup.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return el('div', { className: 'card' }, el('h3', { textContent: 'Backup' }),
    el('p', { className: 'dim', textContent: 'Progress lives on this phone only. Save a backup now and then.' }),
    el('button', { className: 'wide', textContent: 'Save backup', onclick: download }),
    el('button', { className: 'wide', textContent: 'Restore backup', onclick: () => file.click() }), file);
}
