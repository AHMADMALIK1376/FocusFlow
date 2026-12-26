// What each kind of scan is called here, which data it is compared with, and how its rows are shown and
// edited. Reading, matching and saving are the web scanner's own rules (frontend/src/features/scanner).
import { assignmentsScan } from '@web/features/scanner/kinds/assignments';
import { examsScan } from '@web/features/scanner/kinds/exams';
import { gradesScan } from '@web/features/scanner/kinds/grades';
import { subjectsScan } from '@web/features/scanner/kinds/subjects';
import { reconcile } from '@web/features/scanner/reconcile';
import { rebuildRows } from '@web/features/scanner/tableLayout';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { fullDay, longDate, SHORT, timeSpan } from '@/lib/dates';
import { roomText, TYPES } from '@/lib/study';

const subjectOf = (ctx, id) => (ctx.subjects || []).find((s) => s.id === id);
const join = (list, by = ', ') => list.filter((x) => x !== '' && x != null).join(by);
const slotText = (s) => join([SHORT[s.day] || s.day, timeSpan(s.start, s.end), roomText(s.room)]);

export const KINDS = {
  timetable: {
    rules: subjectsScan, table: true, icon: 'calendar-days', title: 'Timetable', reading: 'Reading your timetable',
    color: (d) => d.color,
    name: (d) => d.name || d.code || 'Subject with no name',
    line: (d) => (d.schedule || []).filter((s) => s.day && s.start).map(slotText).join('\n') || 'No class times',
    check: (d) => !(d.schedule || []).some((s) => s.day && s.start && s.end),
    fields: [
      { key: 'name', label: 'Subject' }, { key: 'code', label: 'Code' }, { key: 'instructor', label: 'Teacher' },
      { key: 'creditHours', label: 'Credit hours', kind: 'number' }, { key: 'schedule', kind: 'slots' },
    ],
  },
  exams: {
    rules: examsScan, table: true, icon: 'calendar-clock', title: 'Date sheet', reading: 'Reading your date sheet',
    color: (d, ctx) => subjectOf(ctx, d.subjectId)?.color,
    name: (d) => d.title || 'Exam with no title',
    line: (d) => join([d.date ? fullDay(d.date) : 'No date', fmt12(d.time), roomText(d.location)]),
    check: (d) => !d.time || !d.subjectId,
    fields: [
      { key: 'title', label: 'Title' }, { key: 'subjectId', label: 'Subject', kind: 'subject' }, { key: 'type', label: 'Type', kind: 'pick', options: TYPES },
      { key: 'date', label: 'Date', kind: 'date' }, { key: 'time', label: 'Time', kind: 'time' }, { key: 'duration', label: 'Length in minutes', kind: 'number' },
      { key: 'location', label: 'Room' }, { key: 'notes', label: 'Note', kind: 'long' },
    ],
  },
  marks: {
    rules: gradesScan, icon: 'award', title: 'Marks', reading: 'Reading your marks',
    color: (d, ctx) => subjectOf(ctx, d.subjectId)?.color,
    name: (d) => d.title || 'Mark with no name',
    line: (d, ctx) => join([subjectOf(ctx, d.subjectId)?.name || 'No subject yet', d.score !== '' && d.score != null ? `${d.score} out of ${d.maxScore ?? '?'}` : 'No score', d.weight ? `counts ${d.weight}%` : '']),
    check: (d) => !d.weight,
    fields: [
      { key: 'title', label: 'Name' }, { key: 'subjectId', label: 'Subject', kind: 'subject' },
      { key: 'category', label: 'Type', kind: 'pick', options: ['Quiz', 'Assignment', 'Midterm', 'Final', 'Project', 'Other'] },
      { key: 'score', label: 'Score', kind: 'number' }, { key: 'maxScore', label: 'Out of', kind: 'number' }, { key: 'weight', label: 'Counts for (%)', kind: 'number' },
    ],
  },
  assignments: {
    rules: assignmentsScan, icon: 'file-text', title: 'Assignments', reading: 'Reading your assignments',
    color: (d, ctx) => subjectOf(ctx, d.subjectId)?.color,
    name: (d) => d.title || 'Assignment with no title',
    line: (d, ctx) => join([subjectOf(ctx, d.subjectId)?.name, d.dueDate ? `Due ${longDate(d.dueDate)}` : 'No due date', d.done ? 'Already done' : '']),
    check: (d) => !d.dueDate,
    fields: [
      { key: 'title', label: 'Title' }, { key: 'subjectId', label: 'Subject', kind: 'subject' }, { key: 'dueDate', label: 'Due date', kind: 'date' }, { key: 'note', label: 'Note', kind: 'long' },
    ],
  },
};

// The words of a picture as lines of text, top to bottom, with a wide gap between cells of a table.
export function linesFromWords(words) {
  const list = words.filter((w) => String(w.text || '').trim()).map((w) => ({ ...w, h: w.bbox.y1 - w.bbox.y0, cy: (w.bbox.y0 + w.bbox.y1) / 2 }));
  const lines = [];
  for (const w of list.sort((a, b) => a.cy - b.cy)) {
    const line = lines[lines.length - 1];
    if (line && Math.abs(w.cy - line.cy) < Math.min(w.h, line.h) * 0.6) {
      line.words.push(w);
      line.cy = line.words.reduce((s, x) => s + x.cy, 0) / line.words.length;
    } else lines.push({ cy: w.cy, h: w.h, words: [w] });
  }
  return lines.map(({ words: row, h }) => row.sort((a, b) => a.bbox.x0 - b.bbox.x0)
    .map((w, i) => (i ? (w.bbox.x0 - row[i - 1].bbox.x1 > h * 1.5 ? '   ' : ' ') : '') + w.text).join('')).join('\n');
}

// Text → { rows, unread }: the rows it could make, and the lines it could not use (shown, never dropped).
export function readText(kind, text, ctx, opts = {}) {
  const found = kind.rules.parse(text, ctx, opts);
  const unread = found.unread?.length ? found.unread : found.length ? [] : String(text).split('\n').map((l) => l.trim()).filter(Boolean);
  return { rows: [...found], unread: unread.slice(0, 15) };
}

// A portal table is read by position first (a wrapped row stays whole), then as plain lines.
export function readWords(kind, words, ctx, opts = {}) {
  const table = kind.table ? rebuildRows(words) : null;
  const byPlace = table ? readText(kind, table, ctx, opts) : null;
  return byPlace?.rows.length ? byPlace : readText(kind, linesFromWords(words), ctx, opts);
}

// The rows next to what is saved. rows: [{ data, existing, changes, status, valid }]
export function compare(kind, datas, ctx, opts = {}) {
  const saved = kind.rules.existing(ctx, datas, opts);
  const out = reconcile(datas, saved, { match: (s, e) => kind.rules.match(s, e, ctx), fields: kind.rules.fields(ctx) });
  return {
    ...out,
    rows: out.rows.map((r) => ({ ...r, valid: kind.rules.isValid(r.data, ctx) })),
    old: out.unmatched.filter((e) => !kind.rules.removable || kind.rules.removable(e)), // what "Replace" would clear
  };
}

export function countLine(rows, saved) {
  const n = (s) => rows.filter((r) => r.status === s).length;
  const parts = [n('new') ? `${n('new')} new` : '', n('changed') ? `${n('changed')} changed` : '', n('same') ? `${n('same')} already saved` : ''].filter(Boolean);
  return saved ? `Fewer than half match: ${parts.join(', ')}` : parts.join(', ');
}

// Saves one by one. Old items are only cleared once everything new is safely saved.
// → { created, updated, removed, failed: [names], reason }
export async function saveAll(kind, { rows, old }, ctx, opts = {}) {
  const { rules } = kind;
  const done = { created: 0, updated: 0, removed: 0, failed: [], reason: '' };
  const attempt = async (key, name, fn) => {
    try { await fn(); done[key] += 1; } catch (e) { done.failed.push(name); done.reason = done.reason || e.message; }
  };
  for (const r of rows.filter((x) => x.valid && x.status === 'new')) await attempt('created', kind.name(r.data), () => rules.create(r.data, ctx, opts));
  for (const r of rows.filter((x) => x.valid && x.status === 'changed')) await attempt('updated', kind.name(r.data), () => rules.update(r.existing, r.data, r.changes, ctx, opts));
  if (!done.failed.length) for (const e of old || []) await attempt('removed', rules.label(e, ctx), () => rules.remove(e, ctx, opts));
  return done;
}

export const savedLine = (kind, done) => [
  done.created ? `${done.created} added` : '', done.updated ? `${done.updated} updated` : '', done.removed ? `${done.removed} ${kind.rules.removedWord}` : '',
].filter(Boolean).join(', ');
