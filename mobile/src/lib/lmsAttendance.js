// Present and Absent from the university LMS. The LMS gives these to no other app, so the student signs in on the
// university's own page inside this app, and lmsReader.js reads their Attendance pages there. The sign-in stays
// on that page: nothing here sees the password, and only the attendance text goes to the server.
import { api, post, put } from './api';
import { readJson, writeJson } from './storage';

const LAST = 'data:lmsAttendance'; // { at, asked }: the last reading, and when a new sign-in was last asked for. Goes with the account.
export const READ_EVERY_MS = 6 * 3600000;
const ASK_EVERY_MS = 20 * 3600000;

export const fromLms = (prefs) => prefs?.attendanceFrom === 'lms';
export const lastReading = async () => (await readJson(LAST)) || {};
export const noteReading = async (patch) => writeJson(LAST, { ...(await lastReading()), ...patch });
export const readDue = ({ at }, now = Date.now()) => !at || now - at >= READ_EVERY_MS || at > now;
export const askDue = ({ asked }, now = Date.now()) => !asked || now - asked >= ASK_EVERY_MS || asked > now;

// Marked in the account, so the website and emails follow too: no "Did you attend?" while the LMS answers it.
export async function chooseSource(source, update) {
  await update((p) => ({ ...p, attendanceFrom: source }));
  await put('/notify/settings', { attendancePrompts: source !== 'lms' });
}

// A message counts only when it comes from the LMS itself.
export function heard(event, site) {
  try {
    if (new URL(event.url).origin !== site) return null;
    return JSON.parse(event.data);
  } catch { return null; }
}

// What to read: { site, lmsUserId, courseIds, subjectOf }
export async function whatToRead() {
  const [status, mine] = await Promise.all([api('/lms/status'), api('/lms/courses')]);
  if (!status.connected || status.needsReconnect) throw new Error('Connect your LMS first, then bring in attendance.');
  if (!mine.courses?.length) throw new Error('Your LMS courses are not in FocusFlow yet. Bring in what is new, then try again.');
  return { site: new URL(status.site).origin, lmsUserId: mine.lmsUserId, courseIds: mine.courses.map((c) => c.courseId), subjectOf: Object.fromEntries(mine.courses.map((c) => [c.courseId, c.subjectId])) };
}

// Two courses can be one subject (a class and its lab), so their classes go to the server together.
export function bySubject(courses, subjectOf) {
  const out = {};
  for (const c of courses) if (c.text && subjectOf[c.courseId]) out[subjectOf[c.courseId]] = [out[subjectOf[c.courseId]], c.text].filter(Boolean).join('\n');
  return out;
}

export async function saveReading(courses, subjectOf) {
  const sum = { subjects: 0, added: 0, changed: 0, same: 0, failed: courses.filter((c) => c.failed).length, pages: courses.reduce((n, c) => n + (c.pages || 0), 0) };
  for (const [subjectId, text] of Object.entries(bySubject(courses, subjectOf))) {
    try {
      const r = await post('/lms/attendance', { subjectId, text });
      sum.subjects += 1;
      sum.added += r.added; sum.changed += r.changed; sum.same += r.same;
    } catch (e) {
      if (e.status !== 400) throw e; // 400: no class is marked in this subject yet
    }
  }
  if (sum.failed < courses.length) await noteReading({ at: Date.now() });
  return sum;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export function readingText(sum) {
  const missed = sum.failed ? ` ${count(sum.failed, 'course', 'courses')} could not be read.` : '';
  if (!sum.pages) return `No Attendance page was found on your LMS.${missed}`;
  if (!sum.subjects) return `Your teachers have not marked any class yet.${missed}`;
  const found = sum.added + sum.changed + sum.same;
  return `${count(found, 'class', 'classes')} in ${count(sum.subjects, 'subject', 'subjects')}: ${sum.added || sum.changed ? [sum.added && `${sum.added} new`, sum.changed && `${sum.changed} changed to match the LMS`].filter(Boolean).join(', ') : 'nothing new'}.${missed}`;
}
