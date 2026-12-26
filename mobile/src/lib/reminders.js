// Which reminders this phone should show, and when. The server also sends email reminders; these are the
// phone's own, set ahead of time, so they arrive on time even with no internet or a sleeping server.
import { startOf } from '@web/features/exams/examsLogic';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { addDays, ymd } from './dates';
import { asksAfter, classesOnDate, isDone, marksOn, roomText } from './study';

export const DAYS_AHEAD = 7;
export const MAX_REMINDERS = 120; // Android allows 500 per app; a week of a full timetable stays well under this

export const DEFAULTS = {
  digestEnabled: true, digestTime: '07:00', classReminders: true, deadlineReminders: true, attendancePrompts: true,
  leadMinutes: 60, attendanceDelay: 0, submitPrompts: true, submitLead: 180, quizFollowups: true, quizFollowupDelay: 20,
};

export const SIT = ['Exam', 'Quiz', 'Test', 'Viva', 'Practical', 'Presentation'];
export const MARKED = ['Exam', 'Quiz', 'Test'];
const at = (day, minutes) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60);
const before = (date, minutes) => new Date(date.getTime() - minutes * 60000);
const minutesOf = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const leadText = (m) => (m <= 0 ? 'now' : m === 1 ? 'in 1 minute' : m % 60 === 0 && m > 60 ? `in ${m / 60} hours` : `in ${m} minutes`);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// [{ id, at: Date, title, body, kind, data }], soonest first. Nothing in the past.
export function planReminders({ subjects, exams, assignments, attendance, settings, calendar, now = new Date() }) {
  const s = { ...DEFAULTS, ...settings };
  const lead = Math.max(0, Number(s.leadMinutes) || 0);
  const out = [];
  const add = (r) => { if (r.at > now) out.push(r); };
  const open = (exams || []).filter((e) => !e.isDone && e.date);
  const todo = (assignments || []).filter((a) => !isDone(a) && a.dueDate);

  for (let i = 0; i < DAYS_AHEAD; i += 1) {
    const day = addDays(now, i);
    const date = ymd(day);
    const classes = classesOnDate(subjects, day, calendar);
    const marks = marksOn(attendance, date);

    if (s.digestEnabled) {
      const due = [...open.filter((e) => e.date === date), ...todo.filter((a) => String(a.dueDate).slice(0, 10) === date)];
      if (classes.length || due.length) {
        add({
          id: `digest:${date}`, at: at(day, minutesOf(s.digestTime) ?? 420), kind: 'digest', data: { url: '/' },
          title: `Today: ${[classes.length ? count(classes.length, 'class', 'classes') : '', due.length ? count(due.length, 'deadline', 'deadlines') : ''].filter(Boolean).join(', ')}`,
          body: [
            ...classes.map((c) => [`${fmt12(c.startTime)} ${c.subject.name}`, roomText(c.room)].filter(Boolean).join(', ')),
            ...due.map((x) => `${x.time ? `${fmt12(x.time)} ` : ''}${x.dueDate ? 'Due' : x.type}: ${x.title}`),
          ].join('\n'),
        });
      }
    }
    for (const c of classes) {
      if (s.classReminders) {
        const m = c.subject.remindBefore ?? lead;
        add({ id: `class:${c.slot.id}:${date}:${c.start}`, at: before(at(day, c.start), m), kind: 'class', title: `${c.subject.name} ${m > 0 ? leadText(m) : 'starts now'}`, body: [roomText(c.room), fmt12(c.startTime)].filter(Boolean).join(', '), data: { url: `/subject/${c.subject.id}` } });
      }
      if (s.attendancePrompts && asksAfter(c.subject) && !marks[c.subject.id]) {
        const m = c.subject.attendanceAfter ?? s.attendanceDelay;
        add({ id: `att:${c.slot.id}:${date}:${c.start}`, at: at(day, c.end + (Number(m) || 0)), kind: 'attendance', title: `Did you attend ${c.subject.name}?`, body: [fmt12(c.startTime), roomText(c.room)].filter(Boolean).join(', '), data: { url: '/', subjectId: c.subject.id, date } });
      }
    }
  }

  const last = addDays(now, DAYS_AHEAD);
  for (const e of open) {
    const start = startOf(e);
    if (!e.time || start > last) continue;
    const name = [e.subjectName, e.title].filter(Boolean).join(': ');
    if (s.deadlineReminders) add({ id: `exam:${e.id}`, at: before(start, lead), kind: 'exam', title: `${name} ${lead > 0 ? leadText(lead) : 'now'}`, body: [roomText(e.location), fmt12(e.time)].filter(Boolean).join(', '), data: { url: `/plan?open=e${e.id}` } });
    if (s.quizFollowups && MARKED.includes(e.type)) {
      add({ id: `quiz:${e.id}`, at: new Date(start.getTime() + ((Number(e.duration) || 60) + (Number(s.quizFollowupDelay) || 0)) * 60000), kind: 'quiz', title: `How did ${e.title} go?`, body: 'Add your marks while you remember', data: { url: e.subjectId ? `/grades/${e.subjectId}?add=1` : '/grades' } });
    }
  }
  if (s.submitPrompts) {
    const hours = Math.max(0, Number(s.submitLead) || 0);
    const handIns = [
      ...open.filter((e) => !SIT.includes(e.type)).map((e) => ({ key: `e${e.id}`, title: e.title, date: e.date, time: e.time, data: { examId: e.id } })),
      ...todo.map((a) => ({ key: `a${a.id}`, title: a.title, date: String(a.dueDate).slice(0, 10), data: { assignmentId: a.id } })),
    ];
    for (const h of handIns) {
      const due = startOf({ date: h.date, time: h.time || '23:59' });
      if (due > last) continue;
      add({ id: `submit:${h.key}`, at: before(due, hours), kind: 'submit', title: `${h.title} is due ${leadText(hours)}. Did you submit?`, body: `Due ${fmt12(h.time || '23:59')}`, data: { url: '/plan', ...h.data } });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_REMINDERS);
}
