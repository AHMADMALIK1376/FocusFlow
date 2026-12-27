// The sums of the timer page.
import { groupByDay } from '@web/features/focus/focusStats';
import { MAX_MINUTES } from './focusRun';

// ----- the clock's length, in seconds, as hours, minutes and seconds -----
export const partsOf = (seconds) => ({ h: Math.floor(seconds / 3600), m: Math.floor(seconds / 60) % 60, s: seconds % 60 });
export const MAX_SECONDS = MAX_MINUTES * 60;
// `text` was typed into one of the three boxes.
export function withPart(seconds, part, text) {
  const n = Math.min({ h: MAX_MINUTES / 60, m: 59, s: 59 }[part], Number(String(text).replace(/\D/g, '')) || 0);
  const p = { ...partsOf(seconds), [part]: n };
  return Math.min(MAX_SECONDS, p.h * 3600 + p.m * 60 + p.s);
}
// The minute a finger points at on the dial; x and y are measured from its middle.
export const minuteAt = (x, y) => Math.round((((Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 60) % 60;

// ----- what someone studies: their subjects, and the purposes they saved themselves -----
export const MAX_PURPOSES = 20;
const clean = (text) => String(text || '').trim().replace(/\s+/g, ' ');
const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
export const savedPurposes = (prefs) => (Array.isArray(prefs?.focusPurposes) ? prefs.focusPurposes.filter((p) => typeof p === 'string' && clean(p)) : []);
export const addPurpose = (text) => (prefs) => ({ ...prefs, focusPurposes: [clean(text), ...savedPurposes(prefs).filter((p) => !same(p, text))].slice(0, MAX_PURPOSES) });
export const removePurpose = (text) => (prefs) => ({ ...prefs, focusPurposes: savedPurposes(prefs).filter((p) => !same(p, text)) });
// The rows of the drop-down for what is typed so far. A name picked from it shows every row again.
// canSave: what is typed is new, so it can be kept.
export function purposeRows(subjects, saved, typed) {
  const all = [...saved.filter((p) => !subjects.some((s) => same(s, p))).map((name) => ({ name, own: true })), ...subjects.map((name) => ({ name }))];
  const known = all.some((r) => same(r.name, typed));
  const find = clean(typed).toLowerCase();
  return { rows: !find || known ? all : all.filter((r) => r.name.toLowerCase().includes(find)), canSave: Boolean(find) && !known };
}

// The newest sessions, in groups of a day.
export const latestDays = (sessions, count, now) => groupByDay(groupByDay(sessions, now).flatMap((g) => g.items).slice(0, count), now);
