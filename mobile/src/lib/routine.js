// The daily routine: what is on each day, what can be ticked, and what is sent when an activity is saved.
// The rules themselves are the website's.
import { dateOfWeekday, isDoneOn, isFutureDay, todayShort } from '@web/features/routine/routineDays';

export const colourOn = (r, day) => r.dayColors?.[day] || r.color || null;
export const activitiesOn = (routines, day) => (routines || []).filter((r) => r.repeatOn?.includes(day)).sort((a, b) => String(a.time).localeCompare(String(b.time)));

// Today can be ticked and unticked. An earlier day this week can only be unticked, and a day to come not at all.
export const canTick = (r, day, now = new Date()) => day === todayShort(now) || (!isFutureDay(day, now) && isDoneOn(r, day, now));
export const tickDate = (day, now = new Date()) => dateOfWeekday(day, now);

// Days keep the colour they have on the web unless a new colour is picked here.
export function routineBody({ activity, time, days, colour }, old = null) {
  const recolour = !old || colour !== colourOn(old, old.repeatOn?.[0]);
  return { activity: activity.trim(), time, repeatOn: days, dayColors: Object.fromEntries(days.map((d) => [d, (!recolour && old.dayColors?.[d]) || colour])) };
}
