import { byDay, digitsOnly, firstName, itemText, joinAddress, planClasses, sizeText, standing, stillGood, toSave } from './roomShare';

const cls = (name, day, start, end, more) => ({ name, code: null, day, start, end, room: 'R1', creditHours: 3, ...more });
const mine = [{ id: 's1', name: 'Database Systems', code: 'DB', schedule: [{ day: 'Tuesday', start: '11:00', end: '12:30' }] }];

test('sizes and counts in plain words', () => {
  expect(sizeText(10)).toBe('1 KB');
  expect(sizeText(5 * 1024 * 1024)).toBe('5 MB');
  expect(sizeText(2.4e6)).toBe('2.3 MB');
  expect(itemText({ kind: 'cards', count: 1 })).toBe('1 card');
  expect(itemText({ kind: 'timetable', count: 2 })).toBe('2 classes a week');
});

test('codes, names and the address in the QR code', () => {
  expect(digitsOnly('420 271 9')).toBe('420271');
  expect(digitsOnly(null)).toBe('');
  expect(firstName('  Sara Khan')).toBe('Sara');
  expect(firstName('')).toBe('you');
  expect(joinAddress('420271', 'https://x.test')).toBe('https://x.test/room-share/join?code=420271');
});

test('an item the server knows is only named; cards are sent as their deck, not their words', () => {
  expect(toSave({ id: 'i1', kind: 'file', name: 'a' })).toEqual({ id: 'i1' });
  expect(toSave({ kind: 'cards', deckId: 'd1', name: 'x', count: 2 })).toEqual({ kind: 'cards', deckId: 'd1' });
  expect(toSave({ kind: 'file', name: 'a.pdf', size: 3, file: { type: 'application/pdf' } })).toEqual({ kind: 'file', name: 'a.pdf', size: 3, mime: 'application/pdf' });
});

test('things the server forgot are sent again as new, or left out when they cannot be', () => {
  const items = [{ id: 'a', kind: 'file', name: 'old' }, { id: 'b', kind: 'file', file: {} }, { id: 'c', kind: 'cards', deckId: 'd' }, { kind: 'timetable' }];
  expect(stillGood(items).map((i) => [i.kind, i.id])).toEqual([['file', undefined], ['cards', undefined], ['timetable', undefined]]);
  expect(stillGood(items, [{ id: 'a' }]).map((i) => i.id)).toEqual(['a', undefined, undefined, undefined]);
});

test('classes are in the order of the week', () => {
  const sorted = byDay([cls('c', 'Wednesday', '09:00', '10:00'), cls('b', 'Monday', '11:00', '12:00'), cls('a', 'Monday', '09:00', '10:00')]);
  expect(sorted.map((c) => c.name)).toEqual(['a', 'b', 'c']);
});

test('a class is mine already, clashes, or is free; one that starts when mine ends is free', () => {
  expect(standing(mine, cls('Databases', 'Tuesday', '11:00', '12:30', { code: 'db' }))).toEqual({ mine: true });
  expect(standing(mine, cls('Networks', 'Tue', '12:00', '13:00'))).toMatchObject({ clash: 'Database Systems' });
  expect(standing(mine, cls('Networks', 'Tuesday', '12:30', '14:00'))).toBeNull();
  expect(standing(mine, cls('Networks', 'Monday', '11:00', '12:30'))).toBeNull();
});

test('picked classes join a subject I have, keep its slots, and make each new subject once', () => {
  const plan = planClasses(mine, [
    cls('Database Systems', 'Friday', '08:00', '09:00', { code: 'DB' }),
    cls('Networks', 'Monday', '09:00', '10:00'), cls('networks', 'Wednesday', '09:00', '10:00'), cls('Networks', 'Monday', '09:00', '10:00'),
  ]);
  expect(plan).toHaveLength(2);
  expect(plan[0].subject).toBe(mine[0]);
  expect(plan[0].schedule.map((s) => s.day)).toEqual(['Tuesday', 'Friday']);
  expect(plan[1].data.name).toBe('Networks');
  expect(plan[1].schedule).toHaveLength(2);
  expect(mine[0].schedule).toHaveLength(1);
});
