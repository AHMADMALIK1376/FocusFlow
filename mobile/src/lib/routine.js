// The daily routine: what is on each day, what can be ticked, and what is sent when an activity is saved.
// The rules themselves are the website's.
import { dateOfWeekday, isDoneOn, isFutureDay, localYMD, todayShort, WEEK } from '@web/features/routine/routineDays';
import { DEFAULT_ROUTINE_COLOR, orderDays } from '@web/features/routine/routinePlan';

export const colourOn = (r, day) => r.dayColors?.[day] || r.color || null;
export const activitiesOn = (routines, day) => (routines || []).filter((r) => r.repeatOn?.includes(day)).sort((a, b) => String(a.time).localeCompare(String(b.time)));

// Today can be ticked and unticked. An earlier day this week can only be unticked, and a day to come not at all.
export const canTick = (r, day, now = new Date()) => day === todayShort(now) || (!isFutureDay(day, now) && isDoneOn(r, day, now));
export const tickDate = (day, now = new Date()) => dateOfWeekday(day, now);

// 'done', 'missed' (its time has passed this week without a tick) or 'next' (still to come).
export function stateOn(r, day, now = new Date()) {
  if (isDoneOn(r, day, now)) return 'done';
  if (isFutureDay(day, now)) return 'next';
  if (day !== todayShort(now)) return 'missed';
  const [h, m] = String(r.time || '00:00').split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m ? 'missed' : 'next';
}
export function dayCounts(list, day, now) {
  const n = { done: 0, missed: 0, next: 0 };
  list.forEach((r) => { n[stateOn(r, day, now)] += 1; });
  return n;
}

// The last `n` dates that fall on this weekday, oldest first, today included.
export function lastDates(day, n, now = new Date()) {
  const back = (WEEK.indexOf(todayShort(now)) - WEEK.indexOf(day) + 7) % 7;
  return Array.from({ length: n }, (_, i) => localYMD(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back - (n - 1 - i) * 7)));
}
// How many of them in a row, counted back from the newest, were ticked.
export function weeksInARow(r, dates) {
  let n = 0;
  for (let i = dates.length - 1; i >= 0 && r.completedDays?.includes(dates[i]); i -= 1) n += 1;
  return n;
}

// Which slice of a ring is under a tap at (x, y) from its centre: an index, or -1 when the tap is not on the ring.
export function sliceAt(x, y, count, inner, outer) {
  const r = Math.hypot(x, y);
  if (!count || r < inner || r > outer) return -1;
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  return Math.min(count - 1, Math.floor(turn * count));
}

// The colour of each day an activity is on.
export const coloursOf = (r) => Object.fromEntries(orderDays(r.repeatOn).map((d) => [d, colourOn(r, d) || DEFAULT_ROUTINE_COLOR]));
export const routineBody = ({ activity, time, days, colours }) => ({ activity: activity.trim(), time, repeatOn: days, dayColors: Object.fromEntries(days.map((d) => [d, colours[d] || colours[days[0]] || DEFAULT_ROUTINE_COLOR])) });
