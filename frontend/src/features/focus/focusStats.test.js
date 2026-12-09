import {
  isCompleted, sessionDay, durationShort, focusStats, focusStreak, lastSevenDays, groupByDay, sessionProgress, GOAL_CHOICES, PRESETS, buildSession,
} from './focusStats';

// Thursday 10 December 2026, 3 PM local.
const NOW = new Date(2026, 11, 10, 15, 0);
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const s = (id, day, hour, doneMin, setMin, status = 'Completed') => ({
  id, activityName: id, startTime: at(day, hour), endTime: at(day, hour, doneMin), actualDoneSeconds: doneMin * 60, durationSetSeconds: setMin * 60, status,
});

describe('basics', () => {
  it('reads the status in any case', () => {
    expect([isCompleted('Completed'), isCompleted('completed'), isCompleted('Stopped Early'), isCompleted(null)]).toEqual([true, true, false, false]);
  });
  it('puts a session on the local day it ended, or started', () => {
    expect(sessionDay({ endTime: at(9, 23, 50) })).toBe('2026-12-09');
    expect(sessionDay({ startTime: at(8, 10) })).toBe('2026-12-08');
    expect(sessionDay({ endTime: 'nonsense' })).toBeNull();
    expect(sessionDay({})).toBeNull();
  });
  it('writes durations short', () => {
    expect([durationShort(6000), durationShort(3600), durationShort(1500), durationShort(45), durationShort(0), durationShort(null)]).toEqual(['1 h 40 m', '1 h', '25 m', '45 s', '0 m', '0 m']);
  });
});

describe('focusStats', () => {
  const sessions = [
    s('a', 10, 9, 30, 30), s('b', 10, 14, 41, 50, 'Stopped Early'), s('c', 10, 16, 25, 25),
    s('d', 9, 20, 50, 50), s('e', 4, 10, 60, 60), // 6 days ago: still this week
    s('f', 3, 10, 45, 45), // 7 days ago: not this week
    { id: 'g', status: 'Completed' }, // no time: ignored
  ];
  it('adds up today, the last 7 days and the finish rate', () => {
    expect(focusStats(sessions, NOW)).toEqual({
      todaySeconds: 96 * 60, todayCount: 3, weekSeconds: 206 * 60, weekCount: 5,
      streak: 2, completed: 5, total: 6, finishedPct: 83,
    });
  });
  it('is all zeros, with no finish rate, when there are no sessions', () => {
    expect(focusStats([], NOW)).toMatchObject({ todaySeconds: 0, todayCount: 0, weekSeconds: 0, streak: 0, total: 0, finishedPct: null });
  });
});

describe('focusStreak', () => {
  it('counts days in a row up to today', () => {
    expect(focusStreak([s('a', 10, 9, 5, 5), s('b', 9, 9, 5, 5), s('c', 8, 9, 5, 5), s('d', 6, 9, 5, 5)], NOW)).toBe(3);
  });
  it('keeps a streak that ended yesterday alive (today is not over)', () => {
    expect(focusStreak([s('b', 9, 9, 5, 5), s('c', 8, 9, 5, 5)], NOW)).toBe(2);
  });
  it('is broken by a missed day, and ignores sessions that logged nothing', () => {
    expect(focusStreak([s('c', 8, 9, 5, 5)], NOW)).toBe(0);
    expect(focusStreak([s('a', 10, 9, 0, 25, 'Stopped Early')], NOW)).toBe(0);
  });
});

describe('lastSevenDays', () => {
  it('is seven days, oldest first, today last, with each day\'s total', () => {
    const days = lastSevenDays([s('a', 10, 9, 30, 30), s('b', 10, 14, 20, 20), s('e', 4, 10, 60, 60), s('x', 1, 10, 60, 60)], NOW);
    expect(days.map((d) => d.label)).toEqual(['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Today']);
    expect(days.map((d) => d.seconds / 60)).toEqual([60, 0, 0, 0, 0, 0, 50]);
    expect(days[6].isToday).toBe(true);
  });
});

describe('groupByDay', () => {
  it('groups newest first as Today, Yesterday, then dates', () => {
    const g = groupByDay([s('old', 7, 9, 5, 5), s('t1', 10, 9, 5, 5), s('y', 9, 9, 5, 5), s('t2', 10, 14, 5, 5)], NOW);
    expect(g.map((x) => x.label)).toEqual(['Today', 'Yesterday', 'Mon 7 Dec']);
    expect(g[0].items.map((x) => x.id)).toEqual(['t2', 't1']);
  });
  it('keeps sessions with no time under Earlier', () => {
    expect(groupByDay([{ id: 'n' }], NOW)).toEqual([{ key: 'unknown', label: 'Earlier', items: [{ id: 'n' }] }]);
  });
});

describe('sessionProgress', () => {
  it('is the logged time against the goal, 0 to 100', () => {
    expect([sessionProgress(s('a', 10, 9, 41, 50)), sessionProgress(s('b', 10, 9, 60, 50)), sessionProgress({ status: 'Completed' }), sessionProgress({})]).toEqual([82, 100, 100, 0]);
  });
});

it('offers sensible goals and presets', () => {
  expect(GOAL_CHOICES).toContain(120);
  expect(PRESETS).toEqual([25, 50, 90]);
});

describe('buildSession', () => {
  const end = new Date(2026, 11, 10, 15, 0);
  const start = new Date(2026, 11, 10, 14, 0);
  it('logs the whole length for a finished run', () => {
    expect(buildSession({ task: ' Essay ', start, total: 3000, remaining: 0, complete: true, end })).toEqual({
      activityName: 'Essay', durationSetSeconds: 3000, actualDoneSeconds: 3000, startTime: start.toISOString(), endTime: end.toISOString(), status: 'Completed', remainingSeconds: 0,
    });
  });
  it('logs what was done for a stopped run, never negative and never more than the length', () => {
    expect(buildSession({ task: 'x', start, total: 1500, remaining: 600, complete: false, end })).toMatchObject({ actualDoneSeconds: 900, remainingSeconds: 600, status: 'Stopped Early' });
    expect(buildSession({ task: 'x', start, total: 1500, remaining: 5400, complete: false, end })).toMatchObject({ actualDoneSeconds: 0, remainingSeconds: 1500 });
    expect(buildSession({ task: 'x', total: 1500, remaining: -10, complete: false, end })).toMatchObject({ actualDoneSeconds: 1500, startTime: undefined });
  });
  it('names an unnamed run', () => {
    expect(buildSession({ task: '  ', total: 60, remaining: 0, complete: true, end }).activityName).toBe('Unnamed Session');
  });
});
