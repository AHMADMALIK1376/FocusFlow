// Dates as the server stores them ('YYYY-MM-DD', 'HH:MM') and as the design writes them.
// Always the phone's own calendar day, never the UTC one.
import { fmt12 } from '@web/features/schedule/todayClasses';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const dayName = (d) => DAYS[(d.getDay() + 6) % 7];
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const minutesNow = (d) => d.getHours() * 60 + d.getMinutes();

export function parseYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

export function daysUntil(s, now = new Date()) {
  const d = parseYmd(s);
  if (!d) return null;
  return Math.round((d - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

// "13 Nov 2026"
export function longDate(s) {
  const d = parseYmd(s);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}` : '';
}
// "Friday, 13 November"
export function fullDay(s) {
  const d = parseYmd(s);
  return d ? `${dayName(d)}, ${d.getDate()} ${MONTHS[d.getMonth()]}` : '';
}

// "3 days left", "Today", "1 day late" (the big countdown) and "3 days" (the end of a list row)
export function countdown(s, now = new Date()) {
  const n = daysUntil(s, now);
  if (n == null) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return n > 0 ? `${n} days left` : `${-n} day${n === -1 ? '' : 's'} late`;
}
export const countdownShort = (s, now) => countdown(s, now).replace(' left', '');

// "Today", "Tomorrow", "Friday" within a week, then the date
export function nearDay(s, now = new Date()) {
  const n = daysUntil(s, now);
  if (n == null) return '';
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return n > 1 && n < 7 ? dayName(parseYmd(s)) : fullDay(s);
}

// The time of a moment, like "10:50 AM".
export const clockOf = (at) => { const x = new Date(at); return fmt12(`${x.getHours()}:${String(x.getMinutes()).padStart(2, '0')}`); };

// "11:00 AM to 12:30 PM"
export const timeSpan = (a, b) => [fmt12(a), fmt12(b)].filter(Boolean).join(' to ');
// "9:00 to 10:30 AM" when both halves share AM or PM
export function timeSpanShort(a, b) {
  const x = fmt12(a);
  const y = fmt12(b);
  return x && y && x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)} to ${y}` : timeSpan(a, b);
}

// What someone may type for a time ("9", "9:30 pm", "14:05") as 'HH:MM', or ''.
export function parseTime(text) {
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])?\.?m?\.?\s*$/i.exec(String(text || ''));
  if (!m) return '';
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const half = (m[3] || '').toLowerCase();
  if (half && (h < 1 || h > 12)) return '';
  if (half === 'p' && h < 12) h += 12;
  if (half === 'a' && h === 12) h = 0;
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : '';
}

export function greeting(now) {
  const h = now.getHours();
  return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

// "1h 45m", "45m", "0m"
export function hoursMinutes(seconds) {
  const m = Math.round(Math.max(0, Number(seconds) || 0) / 60);
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}
