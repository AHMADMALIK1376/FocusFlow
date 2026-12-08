// Pure reminder logic — no DB, no network — so every rule is unit-testable.
// The scheduler (services/notificationScheduler.js) loads a user's data, calls
// computeDue() once a minute, and sends whatever comes back.

const DEFAULT_SETTINGS = {
  timezone: process.env.DEFAULT_TZ || 'Asia/Karachi',
  digestEnabled: true,
  digestTime: '07:00',
  classReminders: true,
  deadlineReminders: true,
  routineReminders: true,
  attendancePrompts: true,
  leadMinutes: 60,
  attendanceDelay: 0,      // ask "did you attend?" this many minutes after class ends
  submitPrompts: true,
  submitLead: 180,         // ask "did you submit?" this many minutes before the deadline
  quizFollowups: true,
  quizFollowupDelay: 20,   // ask for quiz marks this many minutes after it ends
  checkinEnabled: true,
  checkinTime: '21:00',    // "is tomorrow a normal day?" — asked the evening before a day that has classes
  emailEnabled: true,
  whatsappEnabled: false,
  whatsappPhone: '',
  whatsappApikey: '',
};

// A reminder is "on time" for this many minutes after its moment. The notification log
// prevents duplicates, so a later tick can safely try again.
const CATCH_UP_MINUTES = 5;
// A server that was asleep or busy wakes up late. A "starts in an hour" reminder is still
// useful until the thing starts, so these reminders stay due until then (see isDue's window).
// Questions and the morning summary stay useful for a few hours.
const LATE_QUESTION_MINUTES = 240;

// Items you hand in (get "Did you submit?") vs. ones you sit (get "How did it go?").
const SUBMIT_TYPES = ['assignment', 'project', 'submission', 'deadline'];
const ASSESS_TYPES = ['quiz', 'test', 'exam'];
const DEFAULT_DURATION = 60; // minutes, when a quiz/exam has no length set
const END_OF_DAY = '23:59';  // due time for items with only a date

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Wall-clock date/time for `date` in an IANA timezone, e.g. Asia/Karachi.
function localParts(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long',
    }).formatToParts(date).map((p) => [p.type, p.value])
  );
  const ymd = `${parts.year}-${parts.month}-${parts.day}`;
  const next = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + 1));
  return {
    date: ymd,
    tomorrow: next.toISOString().slice(0, 10),
    weekday: parts.weekday,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

// "13:05" → 785. Returns null for blank/invalid values.
function toMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

// "13:05" → "1:05 PM"
function fmt12(hhmm) {
  const t = toMinutes(hhmm);
  if (t == null) return '';
  const h = Math.floor(t / 60);
  const m = String(t % 60).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
}

// Routines store "Wed", classes store "Wednesday" — compare on 3 letters.
function sameDay(a, b) {
  return String(a || '').slice(0, 3).toLowerCase() === String(b || '').slice(0, 3).toLowerCase();
}

// Is it time (or a little past time) for something planned at targetMinutes? `windowMinutes`
// is how long after that moment it is still worth sending.
function isDue(nowMinutes, targetMinutes, windowMinutes = CATCH_UP_MINUTES) {
  if (targetMinutes == null) return false;
  const diff = nowMinutes - targetMinutes;
  return diff >= 0 && diff < Math.max(windowMinutes, CATCH_UP_MINUTES);
}

// Reminders "N minutes before" something that starts at startMinutes stay due until it starts.
const untilStart = (before) => Math.max(0, Number(before) || 0);

// How the reminder should say it: on time, the planned lead; late, the real minutes left
// ("starts in 12 minutes"), never a number that is no longer true.
function saidLead(nowMinutes, startMinutes, before) {
  const late = nowMinutes - (startMinutes - before);
  return late < CATCH_UP_MINUTES ? before : Math.max(0, startMinutes - nowMinutes);
}

// Which calendar override (if any) applies to a date. Overrides are a user's manually
// marked (or auto-imported, see the Google-PK holiday import) date ranges — holidays,
// no-class days, or exam/paper periods — that change how class/attendance reminders
// behave that day. When more than one covers the same date (unusual, but a holiday
// could in principle overlap a declared exam_period), exam_period wins, since it still
// needs its own paper-specific prompt rather than going fully silent.
// A substitute day outranks the rest: it is a single date, deliberately set, and it says
// classes DO happen — so it should not be buried by a range someone marked off earlier.
const OVERRIDE_RANK = { substitute_day: 3, exam_period: 2, no_class: 1, holiday: 1 };
function overrideFor(overrides, date) {
  const matches = (overrides || []).filter((o) => o.startDate <= date && date <= o.endDate);
  if (!matches.length) return null;
  return matches.sort((a, b) => (OVERRIDE_RANK[b.kind] || 0) - (OVERRIDE_RANK[a.kind] || 0))[0];
}

// The classes that actually run on one date: the timetable for `weekday`, minus the ones
// a teacher moved off that date, plus the ones moved onto it from elsewhere. A move with
// no toDate is a class called off for that date only. A move whose fromDate and toDate are
// the same date is a time change on the day it already was.
function classesOn(classes, { date, weekday, moves = [] }) {
  const movedOff = new Set(moves.filter((m) => m.fromDate === date).map((m) => m.scheduleId));
  const out = classes.filter((c) => sameDay(c.day, weekday) && !movedOff.has(c.scheduleId));
  for (const m of moves) {
    if (m.toDate !== date) continue;
    const c = classes.find((x) => x.scheduleId === m.scheduleId);
    if (!c) continue; // the slot was deleted since; nothing to put back
    out.push({ ...c, start: m.startTime || c.start, end: m.endTime || c.end, movedFrom: m.fromDate, moveNote: m.note || '' });
  }
  return out.sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0));
}

// Pairs of classes whose times overlap on the same date. This is the check the student
// currently does in his head when a teacher moves a class onto a day that is already
// running another weekday's timetable.
function clashesIn(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const aStart = toMinutes(a.start), aEnd = toMinutes(a.end);
      const bStart = toMinutes(b.start), bEnd = toMinutes(b.end);
      if (aStart == null || aEnd == null || bStart == null || bEnd == null) continue;
      if (aStart < bEnd && bStart < aEnd) out.push([a, b]);
    }
  }
  return out;
}

const typeIs = (t, list) => list.includes(String(t || '').toLowerCase());
// A per-item override wins when it's set (0 is a valid override).
const pick = (override, fallback) => (override === null || override === undefined || override === '' ? fallback : Number(override));

// Structured details for the rich email / WhatsApp layouts. Push pop-ups use
// the plain `title` + `body`; every channel gets the same facts. `icon` is a
// lucide icon name (the app's nav-bar icons), drawn by the email template.
const fact = (icon, label, value) => (value ? { icon, label, value } : null);
const span = (start, end) => [fmt12(start), fmt12(end)].filter(Boolean).join(' – ');

function leadText(mins) {
  if (mins <= 0) return 'now';
  if (mins % 60 === 0) return `in ${mins / 60} hour${mins === 60 ? '' : 's'}`;
  return mins === 1 ? 'in 1 minute' : `in ${mins} minutes`;
}

/**
 * Decide which notifications are due right now for one user.
 *
 * @param {object} p
 * @param {object} p.now        localParts() result for the user's timezone
 * @param {object} p.settings   merged settings (DEFAULT_SETTINGS shape)
 * @param {Array}  p.classes    [{scheduleId, subjectId, name, day, start, end, room, remindBefore?, attendanceAfter?}]
 * @param {Array}  p.routines   [{routineId, name, time, days:[...] }]
 * @param {Array}  p.exams      [{id, title, type, date, time, duration?, location, subjectId?, subjectName}] (not done, today/tomorrow)
 * @param {Array}  p.assignments [{id, title, dueDate, subjectName}] (not done, today/tomorrow)
 * @param {Array}  p.pending    [{id, title, dueDate, subjectName}] not submitted and not due today/tomorrow (overdue, or later); only used by the morning email
 * @param {Array}  p.fresh      [{id, kind: 'assignment'|'quiz', title, date, time, subjectName}] just added from the LMS (one "new" email each)
 * @param {Set}    p.markedSubjectIds subjects that already have attendance for today
 * @param {Array}  p.overrides [{startDate, endDate, kind: 'holiday'|'exam_period'|'no_class', label}]
 *                 user-marked (or auto-imported) date ranges with no real classes.
 * @param {Array}  p.moves [{scheduleId, fromDate, toDate, startTime, endTime, note}] single
 *                 classes a teacher moved off their timetable slot for one date.
 * @param {boolean} p.overridesReady false when the CALENDAR_OVERRIDES table is not there
 *                 yet (migration not run): the evening check-in is not asked, because the
 *                 answer would have nowhere to go.
 * @returns {Array<{key, kind, title, body, url, data?}>}
 */
// "Tue 6 Oct" from a YYYY-MM-DD date (no time zone maths: it is only a label).
function shortDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? String(iso || '') : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
const MAX_PENDING = 8;

function computeDue({ now, settings, classes = [], routines = [], exams = [], assignments = [], pending = [], fresh = [], markedSubjectIds = new Set(), overrides = [], overridesReady = true, moves = [] }) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const lead = Math.max(0, Number(s.leadMinutes) || 0);
  const out = [];

  // Today's override, if any:
  //   holiday / no_class  — no real classes at all, so class and attendance prompts go quiet.
  //   exam_period         — no regular classes either, but the student is sitting papers,
  //                         so attendance prompts switch to a paper-specific one.
  //   substitute_day      — the opposite of a day off: classes DO happen, taken from
  //                         another weekday. When a holiday kills a Monday, the university
  //                         runs Monday's timetable on the Saturday, at the same times.
  const todaysOverride = overrideFor(overrides, now.date);
  const kind = todaysOverride ? todaysOverride.kind : null;
  const substituteToday = kind === 'substitute_day' ? todaysOverride : null;
  const noClassToday = Boolean(kind) && kind !== 'exam_period' && kind !== 'substitute_day';
  const paperPeriodToday = kind === 'exam_period';
  const overrideLabel = todaysOverride && todaysOverride.label
    ? todaysOverride.label
    : kind === 'holiday' ? 'Holiday' : kind === 'exam_period' ? 'Paper period' : 'No classes';

  // Which day's timetable actually runs today.
  const classDay = substituteToday && substituteToday.followsWeekday ? substituteToday.followsWeekday : now.weekday;
  // …then the teachers who moved their own class off it, or onto it from another date.
  const todaysClasses = classesOn(classes, { date: now.date, weekday: classDay, moves });
  const todaysRoutines = routines
    .filter((r) => (r.days || []).some((d) => sameDay(d, now.weekday)))
    .sort((a, b) => (toMinutes(a.time) ?? 0) - (toMinutes(b.time) ?? 0));
  const examsToday = exams.filter((e) => e.date === now.date);
  const examsTomorrow = exams.filter((e) => e.date === now.tomorrow);
  const dueToday = assignments.filter((a) => a.dueDate === now.date);
  const dueTomorrow = assignments.filter((a) => a.dueDate === now.tomorrow);

  // 1) Morning digest — today's timetable at the time the user picked.
  if (s.digestEnabled && isDue(now.minutes, toMinutes(s.digestTime), LATE_QUESTION_MINUTES)) {
    const lines = [];
    if (substituteToday) {
      lines.push(todaysClasses.length
        ? `Running ${classDay}'s classes today (${todaysClasses.length}):`
        : `Running ${classDay}'s timetable today — but there are no classes on it.`);
      for (const c of todaysClasses) {
        lines.push(`• ${fmt12(c.start)}–${fmt12(c.end)}  ${c.name}${c.room ? ` (${c.room})` : ''}`);
      }
    } else if (todaysOverride) {
      lines.push(`${overrideLabel}${paperPeriodToday ? ' — no regular classes today.' : '.'}`);
    } else {
      lines.push(todaysClasses.length ? `Classes today (${todaysClasses.length}):` : 'No classes today.');
      for (const c of todaysClasses) {
        lines.push(`• ${fmt12(c.start)}–${fmt12(c.end)}  ${c.name}${c.room ? ` (${c.room})` : ''}`);
      }
    }
    // Two classes at once, usually because a teacher moved one onto a day that was
    // already running another weekday's timetable. Worth saying out loud: it is the
    // check the student would otherwise do by eye.
    for (const [a, b] of clashesIn(todaysClasses)) {
      lines.push(`• Clash: ${a.name} and ${b.name} overlap (${fmt12(a.start)}–${fmt12(a.end)} and ${fmt12(b.start)}–${fmt12(b.end)}).`);
    }
    if (s.deadlineReminders) {
      for (const e of examsToday) lines.push(`• ${e.type || 'Exam'} today${e.time ? ` at ${fmt12(e.time)}` : ''}: ${e.title}`);
      for (const a of dueToday) lines.push(`• Due today: ${a.title}`);
      for (const e of examsTomorrow) lines.push(`• ${e.type || 'Exam'} tomorrow${e.time ? ` at ${fmt12(e.time)}` : ''}: ${e.title}`);
      for (const a of dueTomorrow) lines.push(`• Due tomorrow: ${a.title}`);
    }
    const notSubmitted = !s.deadlineReminders ? [] : [...pending]
      .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
      .slice(0, MAX_PENDING)
      .map((a) => ({
        title: a.title,
        subjectName: a.subjectName || '',
        overdue: Boolean(a.dueDate) && a.dueDate < now.date,
        label: !a.dueDate ? 'No due date' : a.dueDate < now.date ? `Overdue since ${shortDate(a.dueDate)}` : `Due ${shortDate(a.dueDate)}`,
      }));
    if (notSubmitted.length) {
      lines.push('Not submitted yet:');
      for (const p of notSubmitted) lines.push(`• ${p.title}${p.subjectName ? ` (${p.subjectName})` : ''} — ${p.label.toLowerCase()}`);
      if (pending.length > MAX_PENDING) lines.push(`…and ${pending.length - MAX_PENDING} more`);
    }
    if (s.routineReminders && todaysRoutines.length) {
      lines.push(`Routine: ${todaysRoutines.map((r) => `${fmt12(r.time)} ${r.name}`).join(', ')}`);
    }
    const deadlines = !s.deadlineReminders ? [] : [
      ...examsToday.map((e) => ({ icon: typeIs(e.type, SUBMIT_TYPES) ? 'send' : 'calendar-clock', when: 'Today', time: fmt12(e.time), title: e.title, type: e.type || 'Exam' })),
      ...dueToday.map((a) => ({ icon: 'send', when: 'Today', time: '', title: a.title, type: 'Due' })),
      ...examsTomorrow.map((e) => ({ icon: typeIs(e.type, SUBMIT_TYPES) ? 'send' : 'calendar-clock', when: 'Tomorrow', time: fmt12(e.time), title: e.title, type: e.type || 'Exam' })),
      ...dueTomorrow.map((a) => ({ icon: 'send', when: 'Tomorrow', time: '', title: a.title, type: 'Due' })),
    ];
    out.push({
      key: `digest:${now.date}`,
      kind: 'digest',
      title: `Today, ${now.weekday}`,
      body: lines.join('\n'),
      url: '/dashboard',
      view: {
        headline: `Good morning — it's ${now.weekday}`,
        sub: substituteToday
          ? `Running ${classDay}'s timetable today — ${todaysClasses.length} class${todaysClasses.length === 1 ? '' : 'es'}.`
          : todaysOverride
            ? `${overrideLabel}${paperPeriodToday ? ' — no regular classes today.' : '.'}`
            : todaysClasses.length ? `${todaysClasses.length} class${todaysClasses.length === 1 ? '' : 'es'} on your timetable today.` : 'A free day on your timetable.',
        classes: todaysOverride && !substituteToday ? [] : todaysClasses.map((c) => ({ start: fmt12(c.start), end: fmt12(c.end), name: c.name, room: c.room || '' })),
        override: todaysOverride ? { kind: todaysOverride.kind, label: overrideLabel, follows: substituteToday ? classDay : null } : null,
        clashes: clashesIn(todaysClasses).map(([a, b]) => ({ a: a.name, b: b.name, at: `${fmt12(a.start)}–${fmt12(a.end)}` })),
        deadlines,
        pending: notSubmitted,
        morePending: Math.max(0, pending.length - notSubmitted.length),
        routines: s.routineReminders ? todaysRoutines.map((r) => ({ time: fmt12(r.time), name: r.name })) : [],
      },
    });
  }

  // 2) Class starting soon. Silent on a holiday/no-class/exam-period day — there is no
  //    class to start.
  //    A substitute day is not a day off: those classes are really happening, so they are
  //    reminded about exactly as they would be on the weekday they came from.
  if (s.classReminders && (!todaysOverride || substituteToday)) {
    for (const c of todaysClasses) {
      const start = toMinutes(c.start);
      const before = Math.max(0, pick(c.remindBefore, lead));
      if (start != null && isDue(now.minutes, start - before, untilStart(before))) {
        const said = saidLead(now.minutes, start, before);
        out.push({
          key: `class:${c.scheduleId}:${now.date}`,
          kind: 'class',
          title: `${c.name} ${leadText(said)}`,
          body: `${fmt12(c.start)}–${fmt12(c.end)}${c.room ? ` · Room ${c.room}` : ''}`,
          url: '/subjects',
          view: {
            headline: c.name,
            sub: said > 0 ? `Starts ${leadText(said)} — time to pack up and head over.` : 'Starting now!',
            facts: [fact('clock', 'Time', span(c.start, c.end)), fact('map-pin', 'Room', c.room)].filter(Boolean),
          },
        });
      }
    }
  }

  // 3) Class ended — ask "did you attend?" (skip if already marked). The
  //    delay after the end comes from the subject, else from settings.
  //    A holiday/no_class day stays fully quiet: there is nothing to have attended.
  //    An exam_period day swaps the question: not "did you attend [routine class]?"
  //    (there isn't one) but "did you sit [today's paper]?", once per exam today.
  if (s.attendancePrompts && !noClassToday) {
    if (paperPeriodToday) {
      // Reuses the same `kind: 'attendance'` as a regular class prompt (same answer
      // token shape, same SUBJECT_ATTENDANCE write, same per-subject dedupe) — only the
      // wording and the source (today's paper, not the Routine) differ. An exam with no
      // linked subject can't be tied to attendance, so it gets no prompt here.
      const after = Math.max(0, Number(s.attendanceDelay) || 0);
      for (const e of examsToday) {
        if (!e.subjectId || markedSubjectIds.has(e.subjectId)) continue;
        const start = toMinutes(e.time);
        if (start == null) continue;
        const end = start + (Number(e.duration) > 0 ? Number(e.duration) : DEFAULT_DURATION);
        if (isDue(now.minutes, end + after, LATE_QUESTION_MINUTES)) {
          out.push({
            key: `att:exam:${e.id}:${now.date}`,
            kind: 'attendance',
            title: `Did you sit ${e.title}?`,
            body: `${overrideLabel}. Tap Attended or Missed.`,
            url: '/attendance',
            data: { subjectId: e.subjectId, subjectName: e.subjectName || e.title, date: now.date, examId: e.id, examTitle: e.title },
            view: {
              headline: `Did you sit ${e.title}?`,
              sub: `${overrideLabel} — one tap and it goes straight into your attendance.`,
              facts: [fact('clock', 'Paper', fmt12(e.time)), fact('map-pin', 'Where', e.location)].filter(Boolean),
            },
          });
        }
      }
    } else {
      for (const c of todaysClasses) {
        if (markedSubjectIds.has(c.subjectId)) continue;
        const end = toMinutes(c.end);
        const after = Math.max(0, pick(c.attendanceAfter, Number(s.attendanceDelay) || 0));
        if (end != null && isDue(now.minutes, end + after, LATE_QUESTION_MINUTES)) {
          out.push({
            key: `att:${c.scheduleId}:${now.date}`,
            kind: 'attendance',
            title: `Did you attend ${c.name}?`,
            body: `${fmt12(c.start)}–${fmt12(c.end)}${c.room ? ` · ${c.room}` : ''}. Tap Attended or Missed.`,
            url: '/attendance',
            data: { subjectId: c.subjectId, subjectName: c.name, date: now.date },
            view: {
              headline: `Did you attend ${c.name}?`,
              sub: 'One tap and it goes straight into your attendance.',
              facts: [fact('clock', 'Class', span(c.start, c.end)), fact('map-pin', 'Room', c.room)].filter(Boolean),
            },
          });
        }
      }
    }
  }

  // 4) Exams / quizzes / deadlines with a time, `lead` minutes before.
  if (s.deadlineReminders) {
    for (const e of examsToday) {
      const t = toMinutes(e.time);
      if (t != null && isDue(now.minutes, t - lead, untilStart(lead))) {
        const said = saidLead(now.minutes, t, lead);
        out.push({
          key: `exam:${e.id}:${now.date}`,
          kind: 'exam',
          title: `${e.type || 'Exam'} ${leadText(said)}: ${e.title}`,
          body: [fmt12(e.time), e.subjectName, e.location].filter(Boolean).join(' · '),
          url: '/exams',
          view: {
            headline: e.title,
            sub: `${e.type || 'Exam'} ${leadText(said)}. Deep breath — you've got this.`,
            facts: [fact('clock', 'Starts', fmt12(e.time)), fact('book-open', 'Subject', e.subjectName), fact('map-pin', 'Where', e.location)].filter(Boolean),
          },
        });
      }
    }
  }

  // 5) Hand-ins (assignments, projects, submissions, deadlines — from the
  //    Exams page or the Assignments board): ask "did you submit?" before the
  //    deadline. Items with only a date are due at 23:59. Works across
  //    midnight: something due tomorrow 01:00 is asked today at 22:00.
  if (s.submitPrompts) {
    const submitLead = Math.max(0, Number(s.submitLead) || 0);
    const handIns = [
      ...exams.filter((e) => typeIs(e.type, SUBMIT_TYPES)).map((e) => ({ id: `e:${e.id}`, source: 'exam', itemId: e.id, title: e.title, type: e.type, date: e.date, time: e.time, subjectName: e.subjectName })),
      ...assignments.map((a) => ({ id: `a:${a.id}`, source: 'assignment', itemId: a.id, title: a.title, type: 'Assignment', date: a.dueDate, time: null, subjectName: a.subjectName })),
    ];
    for (const h of handIns) {
      const dueMin = toMinutes(h.time || END_OF_DAY);
      const dayOffset = h.date === now.date ? 0 : h.date === now.tomorrow ? 1440 : null;
      if (dueMin == null || dayOffset == null) continue;
      if (isDue(now.minutes, dayOffset + dueMin - submitLead, untilStart(submitLead))) {
        const dueText = `${h.date === now.date ? 'today' : 'tomorrow'} at ${fmt12(h.time || END_OF_DAY)}`;
        out.push({
          key: `submit:${h.id}:${h.date}`,
          kind: 'submit',
          title: `Did you submit ${h.title}?`,
          body: `${h.type || 'Assignment'}${h.subjectName ? ` · ${h.subjectName}` : ''} · due ${dueText}.`,
          url: h.source === 'exam' ? '/exams' : '/projects',
          data: { source: h.source, itemId: h.itemId, title: h.title },
          view: {
            headline: `Did you submit ${h.title}?`,
            sub: `It's due ${dueText}.`,
            facts: [
              fact('send', 'Type', h.type || 'Assignment'),
              fact('book-open', 'Subject', h.subjectName),
              fact('alarm-clock', 'Due', `${h.date === now.date ? 'Today' : 'Tomorrow'}, ${fmt12(h.time || END_OF_DAY)}`),
            ].filter(Boolean),
          },
        });
      }
    }
  }

  // 6) Quiz / test / exam finished — ask for the marks a little later.
  if (s.quizFollowups) {
    const delay = Math.max(0, Number(s.quizFollowupDelay) || 0);
    for (const e of examsToday) {
      if (!typeIs(e.type, ASSESS_TYPES)) continue;
      const start = toMinutes(e.time);
      if (start == null) continue;
      const end = start + (Number(e.duration) > 0 ? Number(e.duration) : DEFAULT_DURATION);
      if (isDue(now.minutes, end + delay, LATE_QUESTION_MINUTES)) {
        out.push({
          key: `quiz:${e.id}:${now.date}`,
          kind: 'quiz',
          title: `How did ${e.title} go?`,
          body: `Enter your marks for this ${String(e.type || 'quiz').toLowerCase()}${e.subjectName ? ` (${e.subjectName})` : ''}. They go straight into Grades.`,
          url: '/grades',
          data: { examId: e.id, title: e.title, type: e.type, subjectId: e.subjectId || null, date: now.date },
          view: {
            headline: `How did ${e.title} go?`,
            sub: 'Add your marks while you still remember them — they go straight into Grades.',
            facts: [fact('award', String(e.type || 'Quiz'), e.title), fact('book-open', 'Subject', e.subjectName)].filter(Boolean),
          },
        });
      }
    }
  }

  // 7) Daily routine activities, `lead` minutes before.
  if (s.routineReminders) {
    for (const r of todaysRoutines) {
      const t = toMinutes(r.time);
      if (t != null && isDue(now.minutes, t - lead, untilStart(lead))) {
        const said = saidLead(now.minutes, t, lead);
        out.push({
          key: `routine:${r.routineId}:${now.date}`,
          kind: 'routine',
          title: `${r.name} ${leadText(said)}`,
          body: `Daily routine · ${fmt12(r.time)}`,
          url: '/routine',
          view: {
            headline: r.name,
            sub: `Starts ${leadText(said)}. Small steps, every day.`,
            facts: [fact('clock', 'Time', fmt12(r.time))].filter(Boolean),
          },
        });
      }
    }
  }

  // 8) Something new from the LMS: one email each (the log keeps it to one), for an assignment or a quiz the teacher just posted.
  if (s.deadlineReminders) {
    for (const f of fresh) {
      const quiz = f.kind === 'quiz';
      const when = f.date ? `${shortDate(f.date)}${f.time ? ` at ${fmt12(f.time)}` : ''}` : '';
      out.push({
        key: `lmsnew:${quiz ? 'q' : 'a'}:${f.id}`,
        kind: quiz ? 'exam' : 'submit',
        title: `New ${quiz ? 'quiz' : 'assignment'} on your LMS: ${f.title}`,
        body: [f.subjectName, when && (quiz ? when : `due ${when}`)].filter(Boolean).join(' · '),
        url: quiz ? '/exams' : '/projects',
        view: {
          headline: f.title,
          sub: `Your teacher posted a new ${quiz ? 'quiz' : 'assignment'} on the LMS.`,
          facts: [
            fact('book-open', 'Subject', f.subjectName),
            fact(quiz ? 'calendar-clock' : 'alarm-clock', quiz ? 'When' : 'Due', when),
          ].filter(Boolean),
        },
      });
    }
  }

  // 9) Tonight, before a day that has classes: is tomorrow actually a normal day?
  //    Asked only when the answer can change something — tomorrow has classes on the
  //    timetable and is not already marked — so a free day, a weekend or a week already
  //    marked as papers is a quiet evening. Answering writes a calendar override.
  if (s.checkinEnabled && overridesReady && !overrideFor(overrides, now.tomorrow)) {
    const i = WEEKDAYS.indexOf(now.weekday);
    const tomorrowWeekday = i < 0 ? null : WEEKDAYS[(i + 1) % 7];
    const tomorrowsClasses = tomorrowWeekday ? classes.filter((c) => sameDay(c.day, tomorrowWeekday)) : [];
    if (tomorrowsClasses.length && isDue(now.minutes, toMinutes(s.checkinTime), LATE_QUESTION_MINUTES)) {
      const count = tomorrowsClasses.length;
      const howMany = `${count} class${count === 1 ? '' : 'es'}`;
      out.push({
        key: `checkin:${now.tomorrow}`,
        kind: 'checkin',
        title: 'Anything different about tomorrow?',
        body: `${tomorrowWeekday} has ${howMany} on your timetable. If it is a holiday or a paper day, say so and FocusFlow will not ask you to mark attendance.`,
        url: '/attendance',
        data: { date: now.tomorrow },
        view: {
          headline: 'Anything different about tomorrow?',
          sub: `${tomorrowWeekday} has ${howMany} on your timetable. Say so now and FocusFlow will not ask about classes that are not happening.`,
          facts: [
            fact('calendar-days', 'Tomorrow', shortDate(now.tomorrow)),
            fact('graduation-cap', 'On the timetable', howMany),
          ].filter(Boolean),
        },
      });
    }
  }

  return out;
}

// Per-subject attendance report sent after the student answers a prompt.
// rows: [{name, present, absent, late, percentage}]
function attendanceReport(rows, justMarked) {
  const lines = [];
  let attended = 0;
  let missed = 0;
  for (const r of rows) {
    const taken = (r.present || 0) + (r.late || 0);
    attended += taken;
    missed += r.absent || 0;
    if (taken + (r.absent || 0) === 0) continue;
    lines.push(`• ${r.name}: ${taken} attended, ${r.absent || 0} missed — ${r.percentage}%${r.percentage < 75 ? ' (below 75%)' : ''}`);
  }
  const total = attended + missed;
  const overall = total ? Math.round((attended / total) * 100) : null;
  lines.unshift(overall == null ? 'No attendance recorded yet.' : `Overall: ${attended}/${total} classes (${overall}%)`);
  if (justMarked) lines.unshift(`Marked ${justMarked.status} for ${justMarked.subjectName}.`);
  return lines.join('\n');
}

// The same report as structured data for the email / answer-page layout.
function attendanceView(rows, justMarked) {
  let attended = 0;
  let total = 0;
  const list = rows.map((r) => {
    const a = (r.present || 0) + (r.late || 0);
    const t = a + (r.absent || 0);
    attended += a;
    total += t;
    return { name: r.name, attended: a, total: t, pct: t ? Math.round(r.percentage) : 0 };
  });
  return {
    headline: 'Your attendance so far',
    sub: justMarked ? "Saved — here's where every subject stands." : '',
    overall: total ? Math.round((attended / total) * 100) : null,
    attended,
    total,
    rows: list,
    justMarked: justMarked || null,
  };
}

module.exports = {
  DEFAULT_SETTINGS,
  CATCH_UP_MINUTES,
  LATE_QUESTION_MINUTES,
  isDue,
  saidLead,
  SUBMIT_TYPES,
  ASSESS_TYPES,
  WEEKDAYS,
  localParts,
  toMinutes,
  fmt12,
  overrideFor,
  classesOn,
  clashesIn,
  computeDue,
  attendanceReport,
  attendanceView,
};
