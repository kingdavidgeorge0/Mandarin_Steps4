// A web page cannot wake itself up without a server, so the reminder lives in the phone's calendar.
import { el } from './ui.js';
import { get, set, today } from './storage.js';

function calendarLink(time) {
  const start = new Date(`${today()}T${time}:00`);
  if (start < new Date()) start.setDate(start.getDate() + 1);
  const stamp = d => `${d.toLocaleDateString('en-CA').replaceAll('-', '')}T${d.toTimeString().slice(0, 8).replaceAll(':', '')}`;
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Practise Mandarin',
    details: 'Open Mandarin Steps: ' + location.origin + location.pathname,
    dates: `${stamp(start)}/${stamp(new Date(+start + 15 * 60000))}`,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    recur: 'RRULE:FREQ=DAILY'
  });
}

export function reminderCard() {
  const input = el('input', { type: 'time', value: get().remind || '19:00', ariaLabel: 'Reminder time' });
  const add = el('button', { className: 'main wide', textContent: 'Add to Google Calendar', onclick: () => {
    const time = input.value || '19:00';
    set({ remind: time });
    window.open(calendarLink(time), '_blank', 'noopener');
  } });
  return el('div', { className: 'card' }, el('h3', { textContent: 'Daily reminder' }),
    el('p', { className: 'dim', textContent: 'Pick a time, then press Save in Calendar. To change or stop it, edit the event there.' }),
    input, el('div', { className: 'row' }), add);
}
