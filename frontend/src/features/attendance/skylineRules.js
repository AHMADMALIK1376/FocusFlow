// Small rules for the attendance page, kept out of the component so they can be tested on their own.

// The weeks of "Term" view: from the first week that has a class to the last, one week of air either
// side, and never narrower than MIN_TERM_WEEKS (a short run would draw a few huge towers).
// `weekHasClass` is one boolean per week of the year. No classes at all means the whole year.
export const MIN_TERM_WEEKS = 8;
export function termWindow(weekHasClass) {
  const total = weekHasClass.length;
  const first = weekHasClass.indexOf(true);
  if (first === -1) return { start: 0, end: total };
  const last = weekHasClass.lastIndexOf(true);
  let start = Math.max(0, first - 1);
  let end = Math.min(total, last + 2);
  while (end - start < MIN_TERM_WEEKS && (start > 0 || end < total)) {
    if (end < total) end += 1;
    if (end - start < MIN_TERM_WEEKS && start > 0) start -= 1;
  }
  return { start, end };
}

// How many classes in a row the student must attend to climb back to `threshold` percent. Only held
// classes count (present, late, absent), the same rule the percentage uses. null when the subject is
// already at or above it, has no classes yet, or the threshold cannot be reached.
export function classesToRecover(subject, threshold = 75) {
  if (!subject || threshold >= 100) return null;
  const attended = (subject.present || 0) + (subject.late || 0);
  const held = attended + (subject.absent || 0);
  if (held === 0 || attended * 100 >= threshold * held) return null;
  return Math.ceil((threshold * held - 100 * attended) / (100 - threshold));
}

// The class day before (-1) or after (+1) `current` in a sorted list of "YYYY-MM-DD" keys. `current`
// need not be one of them (a day with no classes still has a day before and after). null at either end.
export function neighbourDay(sortedKeys, current, dir) {
  if (dir > 0) return sortedKeys.find((k) => k > current) || null;
  for (let i = sortedKeys.length - 1; i >= 0; i--) if (sortedKeys[i] < current) return sortedKeys[i];
  return null;
}

// Longest and current run of class days attended (a class day with nothing attended breaks it).
// `classDays` is [{ date, attended }] in date order. Each run is { len, start, end }.
export function computeStreaks(classDays) {
  let longest = { len: 0, start: null, end: null };
  let run = 0;
  let runStart = null;

  classDays.forEach((d) => {
    if (d.attended > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run > longest.len) longest = { len: run, start: runStart, end: d.date };
    } else {
      run = 0;
    }
  });

  const current = { len: 0, start: null, end: null };
  for (let i = classDays.length - 1; i >= 0; i--) {
    if (classDays[i].attended <= 0) break;
    current.len += 1;
    current.start = classDays[i].date;
    if (!current.end) current.end = classDays[i].date;
  }
  return { longest, current };
}
