import { JSDOM } from 'jsdom';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, post, put } from '@/lib/api';
import { askDue, bySubject, chooseSource, fromLms, heard, lastReading, readDue, readingText, saveReading, whatToRead } from '@/lib/lmsAttendance';
import { READER, readerScript } from '@/lib/lmsReader';
import { parseAttendanceText } from '../../backend/utils/lmsAttendance';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/lib/api', () => ({ api: jest.fn(), post: jest.fn(), put: jest.fn() }));
beforeEach(() => { jest.clearAllMocks(); return AsyncStorage.clear(); });

const SITE = 'https://lms.iqra.edu.pk';
// The student's own report in Moodle's attendance activity, with a description that would fool a plain text search.
const REPORT = `<table class="generaltable attwidth boxaligncenter"><thead><tr><th>Date</th><th>Description</th><th>Status</th><th>Points</th><th>Remarks</th></tr></thead><tbody>
  <tr><td><nobr>Fri 16 Oct 2026</nobr><br><nobr>1AM - 3:20AM</nobr></td><td>Present your project</td><td>Absent</td><td>0 / 2</td><td></td></tr>
  <tr><td>Fri 23 Oct 2026<br>1AM - 3:20AM</td><td>Regular class session</td><td>Present</td><td>2 / 2</td><td></td></tr>
  <tr><td>Fri 9 Oct 2026<br>1AM - 3:20AM</td><td>Regular class session</td><td colspan="3">User enrolment starts 10.10.2026</td></tr>
  <tr><td>Fri 30 Oct 2026<br>1AM - 3:20AM</td><td>Regular class session</td><td>?</td><td>? / 2</td><td></td></tr></tbody></table>
  <table class="attlist"><tr><td>Taken sessions</td><td>2</td></tr></table>`;
const PAGES = {
  '/course/view.php?id=7': '<a href="https://lms.iqra.edu.pk/mod/attendance/view.php?id=70">Attendance</a><a href="https://lms.iqra.edu.pk/mod/attendance/view.php?id=70">again</a>',
  '/mod/attendance/view.php?id=70&mode=0&view=5': REPORT,
  '/course/view.php?id=8': '<p>One section at a time</p>',
  '/mod/attendance/index.php?id=8': '<a href="view.php?id=80">x</a><a href="/mod/attendance/view.php?id=80">Attendance</a>',
  '/mod/attendance/view.php?id=80&mode=0&view=5': '<p>No sessions</p>',
};
async function read({ at = `${SITE}/my/`, body = '<body></body>', userId = 5, pages = PAGES, ask = { site: SITE, lmsUserId: 5, courseIds: [7, 8, 9] }, sent = 'one' } = {}) {
  const { window: w } = new JSDOM(body, { url: at });
  const said = [];
  const asked = [];
  w.M = { cfg: { userId } };
  w.ReactNativeWebView = { postMessage: (x) => said.push(JSON.parse(x)) };
  w.fetch = async (url) => { asked.push(url); const p = url.slice(SITE.length); const x = pages[p]; return { url: x === 'login' ? `${SITE}/login/index.php` : url, ok: x !== undefined, status: x === undefined ? 404 : 200, text: async () => x }; };
  // eslint-disable-next-line no-new-func
  const run = () => new Function('window', 'ask', `return (${READER})(ask, window)`)(w, ask);
  await run();
  if (sent === 'twice') await run();
  return { said, asked };
}

test('every class on the Attendance page is read from its Status column, and the server understands it', async () => {
  const { said } = await read({ sent: 'twice' }); // the page asks once, however often the script runs
  expect(said.map((x) => x.type)).toEqual(['reading', 'done']);
  const [seven, eight, nine] = said[1].courses;
  expect(parseAttendanceText(seven.text)).toEqual([{ date: '2026-10-16', status: 'Absent' }, { date: '2026-10-23', status: 'Present' }]);
  expect([seven.pages, eight, nine]).toEqual([1, { courseId: 8, pages: 1, text: '' }, { courseId: 9, failed: true }]);
});

test('nothing is read on another site, for another student, or when the LMS is not signed in', async () => {
  expect(await read({ at: 'https://login.microsoftonline.com/common' })).toEqual({ said: [], asked: [] });
  expect(await read({ userId: 6 })).toEqual({ said: [{ type: 'other' }], asked: [] });
  expect(await read({ userId: 0 })).toEqual({ said: [{ type: 'failed', why: 'who' }], asked: [] });
  expect(await read({ at: `${SITE}/login/index.php`, userId: 0 })).toEqual({ said: [{ type: 'login' }], asked: [] });
  expect((await read({ pages: { '/course/view.php?id=7': 'login' } })).said).toEqual([{ type: 'reading' }, { type: 'login' }]);
});

test('the script is whole when it reaches the page, and only the LMS can answer', () => {
  expect(() => new Function(readerScript({ site: SITE, lmsUserId: 5, courseIds: [7] }))).not.toThrow(); // eslint-disable-line no-new-func
  const data = '{"type":"done"}';
  expect(heard({ url: `${SITE}/my/`, data }, SITE)).toEqual({ type: 'done' });
  expect([heard({ url: 'https://lms.iqra.edu.pk.evil.com/', data }, SITE), heard({ url: `${SITE}/`, data: 'x' }, SITE), heard({ data }, SITE)]).toEqual([null, null, null]);
});

test('a class and its lab in one subject are saved together, and an unmarked subject is no error', async () => {
  const courses = [{ courseId: 7, pages: 1, text: 'a' }, { courseId: 8, pages: 1, text: 'b' }, { courseId: 9, pages: 1, text: 'c' }, { courseId: 10, failed: true }];
  const subjectOf = { 7: 's1', 8: 's1', 9: 's2' };
  expect(bySubject(courses, subjectOf)).toEqual({ s1: 'a\nb', s2: 'c' });
  post.mockImplementation(async (p, { subjectId }) => { if (subjectId === 's2') throw Object.assign(new Error('none'), { status: 400 }); return { added: 2, changed: 1, same: 3 }; });
  const sum = await saveReading(courses, subjectOf);
  expect(readingText(sum)).toBe('6 classes in 1 subject: 2 new, 1 changed to match the LMS. 1 course could not be read.');
  expect((await lastReading()).at).toBeGreaterThan(0);
  expect([readingText({ pages: 0, failed: 0 }), readingText({ pages: 2, subjects: 0, failed: 0 })]).toEqual(['No Attendance page was found on your LMS.', 'Your teachers have not marked any class yet.']);
  post.mockRejectedValue(Object.assign(new Error('down'), { status: 500 }));
  await expect(saveReading(courses, subjectOf)).rejects.toThrow('down');
});

test('a reading where every course failed does not count, so it is tried again', async () => {
  await saveReading([{ courseId: 7, failed: true }], { 7: 's1' });
  expect(await lastReading()).toEqual({});
});

test('choosing the LMS keeps the other preferences and stops "Did you attend?"; choosing yourself brings it back', async () => {
  const update = jest.fn();
  await chooseSource('lms', update);
  expect(update.mock.calls[0][0]({ theme: 1 })).toEqual({ theme: 1, attendanceFrom: 'lms' });
  await chooseSource('me', update);
  expect(put.mock.calls).toEqual([['/notify/settings', { attendancePrompts: false }], ['/notify/settings', { attendancePrompts: true }]]);
  expect([fromLms({ attendanceFrom: 'lms' }), fromLms({}), fromLms(null)]).toEqual([true, false, false]);
});

test('it reads again after six hours and asks for a sign-in at most once a day', () => {
  const h = 3600000;
  expect([readDue({}, 0), readDue({ at: 10 * h }, 15 * h), readDue({ at: 10 * h }, 16 * h), readDue({ at: 10 * h }, 9 * h)]).toEqual([true, false, true, true]);
  expect([askDue({}, 0), askDue({ asked: 10 * h }, 29 * h), askDue({ asked: 10 * h }, 30 * h)]).toEqual([true, false, true]);
});

test('what to read needs a connected LMS with courses', async () => {
  const answer = (status, mine) => api.mockImplementation(async (p) => (p === '/lms/status' ? status : mine));
  answer({ connected: true, site: `${SITE}/` }, { lmsUserId: 5, courses: [{ courseId: 7, subjectId: 's1' }] });
  expect(await whatToRead()).toEqual({ site: SITE, lmsUserId: 5, courseIds: [7], subjectOf: { 7: 's1' } });
  answer({ connected: true, needsReconnect: true }, { courses: [] });
  await expect(whatToRead()).rejects.toThrow('Connect your LMS first');
  answer({ connected: true, site: SITE }, { lmsUserId: 5, courses: [] });
  await expect(whatToRead()).rejects.toThrow('not in FocusFlow yet');
});
