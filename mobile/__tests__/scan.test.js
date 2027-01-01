import { compare, countLine, KINDS, linesFromWords, readText, readWords, saveAll } from '@/features/scan/scan';
import { api, post, put } from '@/lib/api';

jest.mock('@/lib/api', () => ({ api: jest.fn(), post: jest.fn(async () => ({})), put: jest.fn(async () => ({})), del: jest.fn(async () => ({})) }));

const ctx = {
  subjects: [{ id: 's1', name: 'Database Systems', code: 'CSC301', color: '#2563EB', instructor: 'Dr. Hina Raza', creditHours: 3, schedule: [{ id: 'x', day: 'Tuesday', start: '11:00', end: '12:30', room: '210' }] }],
  exams: [], grades: [], cards: [],
};
const TIMETABLE = '032610354\tCSC452\tCOMPILER CONSTRUCTION\t2\tMR. ALI\tTUE 01:15 03:20 LR26\n032610355\tCSC301\tDATABASE SYSTEMS\t3\tDR. HINA RAZA\tTUE 11:00 12:30 204';
const word = (text, x, y, w = text.length * 10) => ({ text, bbox: { x0: x, y0: y, x1: x + w, y1: y + 20 } });

test('a pasted timetable: one new subject, one with a changed room', () => {
  const { rows } = readText(KINDS.timetable, TIMETABLE, ctx, { term: 'Semester 5' });
  const out = compare(KINDS.timetable, rows, ctx);
  expect(out.rows.map((r) => r.status)).toEqual(['new', 'changed']);
  expect(countLine(out.rows, false)).toBe('1 new, 1 changed');
  expect(KINDS.timetable.line(rows[0])).toBe('Tue, 1:15 PM to 3:20 PM, LR26');
  expect(out.rows[1].changes.map((c) => c.key)).toEqual(['schedule']);
});

test('saving adds new subjects in the term and keeps what a changed one already had', async () => {
  const { rows } = readText(KINDS.timetable, TIMETABLE, ctx);
  const out = compare(KINDS.timetable, rows, ctx);
  const done = await saveAll(KINDS.timetable, { rows: out.rows, old: [] }, ctx, { term: 'Semester 5' });
  expect(done).toMatchObject({ created: 1, updated: 1, removed: 0, failed: [] });
  expect(post).toHaveBeenCalledWith('/subjects', expect.objectContaining({ code: 'CSC452', term: 'Semester 5' }));
  expect(put).toHaveBeenCalledWith('/subjects/s1', expect.objectContaining({ name: 'Database Systems', color: '#2563EB' }));
  expect(api).not.toHaveBeenCalled();
});

test('old subjects are kept when anything new could not be saved', async () => {
  put.mockClear();
  post.mockRejectedValueOnce(new Error('offline'));
  const { rows } = readText(KINDS.timetable, TIMETABLE.split('\n')[0], ctx);
  const out = compare(KINDS.timetable, rows, ctx);
  expect(out.mostlyDifferent).toBe(true);
  const done = await saveAll(KINDS.timetable, { rows: out.rows, old: out.old }, ctx, {});
  expect(done).toMatchObject({ created: 0, removed: 0, failed: ['Compiler Construction'], reason: 'offline' });
  expect(put).not.toHaveBeenCalled();
});

test('words of a picture become lines, with wide gaps between cells', () => {
  expect(linesFromWords([word('8/10', 300, 12), word('Quiz', 0, 10), word('1', 50, 11), word('Midterm', 0, 60), word('22/30', 300, 62), word(' ', 5, 5)])).toBe('Quiz 1   8/10\nMidterm   22/30');
  expect(linesFromWords([])).toBe('');
});

test('a picture of marks reads as marks for the chosen subject', () => {
  const words = [word('Quiz', 0, 10), word('1', 50, 11), word('8/10', 300, 12), word('5%', 400, 12)];
  const { rows } = readWords(KINDS.marks, words, ctx, { subjectId: 's1' });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ subjectId: 's1', title: 'Quiz 1', score: 8, maxScore: 10 });
});

test('a date sheet and an assignment list read too, and unusable text is shown, not dropped', () => {
  const exams = readText(KINDS.exams, '14-10-2026\tMonday\t09:00 - 12:00\tCSC301\tDatabase Systems\tHall 2', ctx).rows;
  expect(exams[0]).toMatchObject({ subjectId: 's1', date: '2026-10-14', time: '09:00' });
  expect(readText(KINDS.assignments, 'Assignment 1: Linked Lists\nDue Oct 12, 2026', ctx).rows[0]).toMatchObject({ dueDate: '2026-10-12' });
  const none = readText(KINDS.exams, 'hello there\nnothing', ctx);
  expect(none.rows).toEqual([]);
  expect(none.unread).toEqual(['hello there', 'nothing']);
});

test('a removed row still counts as found, so its saved twin is not called old', () => {
  const { rows } = readText(KINDS.timetable, TIMETABLE, ctx);
  const out = compare(KINDS.timetable, rows.map((r) => ({ ...r, removed: true })), ctx);
  expect(out.old).toEqual([]);
  expect(out.rows.every((r) => r.data.removed)).toBe(true);
});
