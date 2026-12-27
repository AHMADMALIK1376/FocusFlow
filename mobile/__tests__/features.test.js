import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { cardCount, dueCards, isDue, roundText, whenDue } from '@/lib/cards';
import { dayOffProblem, dayOffText, holidaysText, moveProblem, moveText, slotOptions } from '@/lib/daysOff';
import { activitiesOn, canTick, coloursOf, dayCounts, lastDates, routineBody, sliceAt, stateOn, weeksInARow } from '@/lib/routine';
import { catchLink, importText, isLmsLink, markText, startedLately } from '@/lib/lms';
import { api } from '@/lib/api';
import { useAll } from '@/lib/data';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn(), router: {} }));
jest.mock('@/lib/save', () => ({ afterChange: jest.fn() }));
jest.mock('@/lib/api', () => ({ api: jest.fn(), post: jest.fn() }));

const now = new Date(2026, 10, 10, 12, 0); // Tuesday 10 November 2026

test('a flashcard is due from its day on, and a new one at once', () => {
  expect([null, '2026-11-09', '2026-11-10', '2026-11-11'].map((dueDate) => isDue({ dueDate }, now))).toEqual([true, true, true, false]);
  expect(dueCards({ cards: [{ id: 1 }, { id: 2, dueDate: '2026-12-01' }] }, now).map((c) => c.id)).toEqual([1]);
  expect(whenDue({ dueDate: '2026-11-11' }, now)).toBe('Back tomorrow');
  expect([cardCount(1), cardCount(2), roundText(2, 2), roundText(1, 2)]).toEqual(['1 card', '2 cards', 'You knew every one', 'You knew 1 of 2. The rest come back today']);
});

test('the routine: order of the day, what can be ticked, and colours kept from the web', () => {
  const walk = { id: 'w', activity: 'Walk', time: '18:00', repeatOn: ['Mon', 'Tue'], dayColors: { Mon: 'red', Tue: 'blue' } };
  const gym = { id: 'g', activity: 'Gym', time: '06:00', repeatOn: ['Tue'] };
  expect(activitiesOn([walk, gym], 'Tue').map((r) => r.id)).toEqual(['g', 'w']);
  expect(canTick(walk, 'Tue', now)).toBe(true);
  expect(canTick(walk, 'Mon', now)).toBe(false);
  expect(canTick(walk, 'Fri', now)).toBe(false);
  expect(routineBody({ activity: ' Walk ', time: '18:00', days: ['Mon', 'Tue', 'Wed'], colours: coloursOf(walk) })).toEqual({ activity: 'Walk', time: '18:00', repeatOn: ['Mon', 'Tue', 'Wed'], dayColors: { Mon: 'red', Tue: 'blue', Wed: 'red' } });
});

test('the routine: done, missed or still to come, and the weeks kept up', () => {
  const at = new Date(2026, 10, 10, 12, 0); // a Tuesday
  const r = (time, completedDays = []) => ({ id: time, time, repeatOn: ['Mon', 'Tue', 'Wed'], completedDays });
  expect(stateOn(r('11:00'), 'Tue', at)).toBe('missed');
  expect(stateOn(r('11:00', ['2026-11-10']), 'Tue', at)).toBe('done');
  expect(stateOn(r('13:00'), 'Tue', at)).toBe('next');
  expect(stateOn(r('13:00'), 'Mon', at)).toBe('missed');
  expect(stateOn(r('08:00'), 'Wed', at)).toBe('next');
  expect(dayCounts([r('11:00'), r('13:00')], 'Tue', at)).toEqual({ done: 0, missed: 1, next: 1 });
  expect(lastDates('Tue', 2, at)).toEqual(['2026-11-03', '2026-11-10']);
  expect(lastDates('Wed', 2, at)).toEqual(['2026-10-28', '2026-11-04']);
  expect(weeksInARow(r('11:00', ['2026-11-03', '2026-11-10']), lastDates('Tue', 8, at))).toBe(2);
  expect(weeksInARow(r('11:00', ['2026-11-03']), lastDates('Tue', 8, at))).toBe(0);
});

test('a tap on the ring finds its slice, clockwise from the top', () => {
  expect(sliceAt(50, -50, 4, 40, 90)).toBe(0);
  expect(sliceAt(50, 50, 4, 40, 90)).toBe(1);
  expect(sliceAt(-50, -50, 4, 40, 90)).toBe(3);
  expect(sliceAt(5, 5, 4, 40, 90)).toBe(-1);
  expect(sliceAt(100, 0, 4, 40, 90)).toBe(-1);
});

test('days off and moved classes say what is wrong before saving', () => {
  expect(dayOffProblem({ kind: 'holiday' })).toBe('Pick a date');
  expect(dayOffProblem({ kind: 'holiday', startDate: '2026-11-10', endDate: '2026-11-09' })).toBe('The last day is before the first');
  expect(dayOffProblem({ kind: 'holiday', startDate: '2026-11-10', endDate: '2026-11-10' })).toBe('');
  const move = { scheduleId: 'k', fromDate: '2026-11-10' };
  expect([moveProblem({}), moveProblem({ scheduleId: 'k' }), moveProblem(move), moveProblem({ ...move, off: true })]).toEqual(['Pick the class', 'Pick the day it was on', 'Pick the new day', '']);
  expect(moveProblem({ ...move, toDate: '2026-11-12', startTime: '10:00', endTime: '09:00' })).toBe('The class ends before it starts');
  expect(dayOffText({ startDate: '2026-11-14', endDate: '2026-11-14', followsWeekday: 'Monday' })).toMatch(/^Runs Monday's classes · /);
  expect(moveText({ fromDate: '2026-11-10', toDate: '2026-11-12', startTime: '16:00' })).toMatch(/, now .* at 4:00 PM$/);
  expect(holidaysText({ added: [1], skipped: ['Eid'] })).toBe('Added 1 public holiday. Left alone, because you had marked those days: Eid.');
  expect(slotOptions([{ name: 'B', schedule: [{ id: '1', day: 'Tuesday', start: '09:00' }] }, { name: 'A', isArchived: true, schedule: [{ id: '2', day: 'Monday', start: '09:00' }] }])).toEqual([{ value: '1', label: 'B, Tue, 9:00 AM', sub: undefined }]);
});

test('an LMS link counts only when this phone asked for it a short while ago', async () => {
  expect([isLmsLink('focusflow://token=abc'), isLmsLink('focusflow://plan'), isLmsLink('/plan')]).toEqual([true, false, false]);
  expect([startedLately(null, 5), startedLately(1000, 2000), startedLately(1000, 1000 + 31 * 60000)]).toEqual([false, true, false]);
  expect(await catchLink('focusflow://token=stranger')).toBe('/');
  await AsyncStorage.setItem('focusflow:lmsWaiting', JSON.stringify(Date.now()));
  expect(await catchLink('focusflow://token=mine')).toBe('/settings/lms');
  expect(await catchLink('focusflow://token=again')).toBe('/'); // good for one sign-in only
  expect([markText({ score: 8, max: 10 }), markText({ score: 7.333, max: null }), markText({ score: null, max: 5 })]).toEqual(['8 of 10', '7.33', 'Not graded yet']);
  expect([importText({ added: 2, same: 1 }), importText({})]).toEqual(['2 new, 1 already the same', 'Nothing to change']);
});

test('what a page can wait for is asked only after what it needs first', async () => {
  const answers = {};
  const asked = [];
  api.mockImplementation((p) => new Promise((yes, no) => { asked.push(p); answers[p] = { yes, no }; }));
  const { result } = await renderHook(() => useAll({ first: '/first' }, {}, { slow: '/slow' }));
  await waitFor(() => expect(asked).toEqual(['/first']));
  expect(result.current.loading).toBe(true);
  await act(async () => answers['/first'].yes([1]));
  expect(result.current).toMatchObject({ first: [1], loading: false, late: { slow: { loading: true } } });
  await waitFor(() => expect(asked).toEqual(['/first', '/slow']));
  await act(async () => answers['/slow'].no(new Error('down')));
  expect(result.current).toMatchObject({ error: null, late: { slow: { loading: false, error: { message: 'down' } } } });
});

describe('the timer page', () => {
  const P = require('@/lib/focusPage');
  test('hours, minutes and seconds make one length, never over four hours', () => {
    expect(P.partsOf(5025)).toEqual({ h: 1, m: 23, s: 45 });
    expect(P.withPart(1500, 'm', '08')).toBe(480);
    expect(P.withPart(1500, 'h', '1')).toBe(5100);
    expect(P.withPart(1500, 's', '99')).toBe(1559);
    expect(P.withPart(1500, 'h', '9')).toBe(P.MAX_SECONDS);
    expect(P.withPart(1500, 'm', '')).toBe(0);
  });
  test('a finger on the dial points at a minute', () => {
    expect([P.minuteAt(0, -5), P.minuteAt(5, 0), P.minuteAt(0, 5), P.minuteAt(-5, 0), P.minuteAt(-0.001, -5)]).toEqual([0, 15, 30, 45, 0]);
  });
  test('own purposes are saved once, kept with the other choices, and can be removed', () => {
    const one = P.addPurpose('  Read  chapter 4 ')({ theme: 'x' });
    expect(one).toEqual({ theme: 'x', focusPurposes: ['Read chapter 4'] });
    expect(P.addPurpose('read chapter 4')(one).focusPurposes).toEqual(['read chapter 4']);
    expect(P.removePurpose('READ chapter 4')(one).focusPurposes).toEqual([]);
    expect(P.savedPurposes({ focusPurposes: 'bad' })).toEqual([]);
  });
  test('the drop-down lists subjects and own purposes, and offers to save a new one', () => {
    const at = (typed) => P.purposeRows(['Maths', 'Physics'], ['Read'], typed);
    expect(at('')).toEqual({ rows: [{ name: 'Read', own: true }, { name: 'Maths' }, { name: 'Physics' }], canSave: false });
    expect(at('maths').rows).toHaveLength(3);
    expect(at('phy')).toEqual({ rows: [{ name: 'Physics' }], canSave: true });
  });
  test('the roadmap shows the newest sessions first', () => {
    const s = (id, day) => ({ id, startTime: new Date(2026, 10, day, 9).toISOString(), endTime: new Date(2026, 10, day, 10).toISOString() });
    const g = P.latestDays([s(1, 8), s(2, 10), s(3, 9)], 2, new Date(2026, 10, 10, 12));
    expect(g.map((x) => [x.label, x.items.map((i) => i.id)])).toEqual([['Today', [2]], ['Yesterday', [3]]]);
  });
});
