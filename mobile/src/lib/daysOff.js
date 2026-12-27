// Days with no classes, swapped days, and one class moved to another date.
import { fmt12 } from '@web/features/schedule/todayClasses';
import { longDate, SHORT } from './dates';

export const KINDS = [
  { value: 'holiday', label: 'Holiday', tone: 'success' },
  { value: 'exam_period', label: 'Papers', tone: 'focus' },
  { value: 'no_class', label: 'No classes', tone: 'muted' },
  { value: 'substitute_day', label: 'Swapped day', tone: 'warn' },
];
export const kindOf = (kind) => KINDS.find((k) => k.value === kind) || { value: kind, label: 'Day off', tone: 'muted' };

export const spanText = (from, to) => (!to || from === to ? longDate(from) : `${longDate(from)} to ${longDate(to)}`);
export const dayOffText = (o) => [o.followsWeekday ? `Runs ${o.followsWeekday}'s classes` : '', spanText(o.startDate, o.endDate)].filter(Boolean).join(' · ');
export const moveText = (m) => (m.toDate ? `${longDate(m.fromDate)}, now ${longDate(m.toDate)}${m.startTime ? ` at ${fmt12(m.startTime)}` : ''}` : longDate(m.fromDate));

// Every class on the timetable, to pick the one that moves.
export const slotOptions = (subjects) => (subjects || []).filter((s) => !s.isArchived)
  .flatMap((s) => (s.schedule || []).filter((x) => x.id).map((x) => ({ value: x.id, label: s.name, sub: [SHORT[x.day] || x.day, fmt12(x.start)].filter(Boolean).join(', ') })))
  .map((o) => ({ ...o, label: `${o.label}, ${o.sub}`, sub: undefined }))
  .sort((a, b) => a.label.localeCompare(b.label));

// What is wrong with the form, or ''.
export function dayOffProblem({ kind, startDate, endDate }) {
  if (!startDate) return 'Pick a date';
  return kind !== 'substitute_day' && endDate && endDate < startDate ? 'The last day is before the first' : '';
}
export function moveProblem({ scheduleId, fromDate, off, toDate, startTime, endTime }) {
  if (!scheduleId) return 'Pick the class';
  if (!fromDate) return 'Pick the day it was on';
  if (off) return '';
  if (!toDate) return 'Pick the new day';
  return startTime && endTime && endTime <= startTime ? 'The class ends before it starts' : '';
}
export const holidaysText = ({ added = [], skipped = [] }) => [
  added.length ? `Added ${added.length} public ${added.length === 1 ? 'holiday' : 'holidays'}.` : 'Every public holiday this year is already here.',
  skipped.length ? `Left alone, because you had marked those days: ${skipped.join(', ')}.` : '',
].filter(Boolean).join(' ');
