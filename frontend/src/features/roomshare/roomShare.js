// Room share: the small rules the pages use, kept apart so they can be tested.
export const MAX_ITEMS = 10;
export const MAX_BYTES = 5 * 1024 * 1024;
export const TIMES = [{ value: 10, label: '10 minutes' }, { value: 30, label: '30 minutes' }, { value: 60, label: '1 hour' }];

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'you';

export function sizeText(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '')} MB`;
}

export const itemText = (item) => {
  if (item.kind === 'file') return sizeText(item.size);
  return item.kind === 'cards' ? plural(item.count, 'card') : `${plural(item.count, 'class', 'classes')} a week`;
};

export const digitsOnly = (text) => String(text || '').replace(/\D/g, '').slice(0, 6);
export const joinAddress = (code, origin = window.location.origin) => `${origin}/room-share/join?code=${code}`;

// What the server needs to know about each thing on the sheet. One it already has is only named.
export const toSave = (item) => {
  if (item.id) return { id: item.id };
  if (item.kind === 'file') return { kind: 'file', name: item.name, size: item.size, mime: item.file.type };
  return item.kind === 'cards' ? { kind: 'cards', deckId: item.deckId } : { kind: 'timetable' };
};

// When the room is gone, or an item was taken off in another window, the server no longer knows it. What can be sent
// again stays on the sheet as new; a file from an earlier visit cannot.
export const stillGood = (items, known = []) => items
  .filter((i) => !i.id || known.some((k) => k.id === i.id) || i.file || i.deckId || i.kind === 'timetable')
  .map((i) => (!i.id || known.some((k) => k.id === i.id) ? i : { ...i, id: undefined }));

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const dayOf = (day) => DAYS.indexOf(String(day || '').slice(0, 3).toLowerCase());
export const shortDay = (day) => String(day || '').slice(0, 3);
export const byDay = (classes) => [...classes].sort((a, b) => dayOf(a.day) - dayOf(b.day) || String(a.start).localeCompare(String(b.start)));

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const mineFor = (subjects, c) => subjects.find((s) => (c.code && s.code ? same(s.code, c.code) : same(s.name, c.name)));
const sameSlot = (a, b) => dayOf(a.day) === dayOf(b.day) && a.start === b.start;

// How a class from the sheet stands against my own week: 'mine' (I have it already), a clash (the subject it falls on
// top of), or null.
export function standing(subjects, c) {
  const own = mineFor(subjects, c);
  if (own && (own.schedule || []).some((slot) => sameSlot(slot, c))) return { mine: true };
  for (const s of subjects) {
    const hit = (s.schedule || []).find((slot) => dayOf(slot.day) === dayOf(c.day) && slot.start < c.end && c.start < slot.end);
    if (hit) return { clash: s.name, day: hit.day, start: hit.start };
  }
  return null;
}

// The picked classes as changes to my subjects: a slot added to a subject I have, or a new subject with its slots.
export function planClasses(subjects, picked) {
  const changes = [];
  picked.forEach((c) => {
    const slot = { day: c.day, start: c.start, end: c.end, room: c.room };
    const own = mineFor(subjects, c);
    let change = changes.find((x) => (own ? x.subject === own : !x.subject && mineFor([x.data], c)));
    if (!change) {
      change = own
        ? { subject: own, schedule: [...(own.schedule || [])] }
        : { data: { name: c.name, code: c.code, creditHours: c.creditHours, instructor: c.instructor }, schedule: [] };
      changes.push(change);
    }
    if (!change.schedule.some((x) => sameSlot(x, slot))) change.schedule.push(slot);
  });
  return changes;
}
