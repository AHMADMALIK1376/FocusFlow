import {
  localToday, nextClass, nextClassLabel, nextClassDate, attendanceBeads, BEAD_LIMIT, shortDate,
  attendanceState, AT_RISK_BELOW, weekSlots, subjectFolderColors, durationLabel,
} from './subjectHub';

// Wednesday 9 December 2026, 11:00 local time.
const WED = new Date(2026, 11, 9, 11, 0);

describe('localToday', () => {
  it('is the local date, not the UTC one', () => {
    expect(localToday(new Date(2026, 11, 10, 2, 30))).toBe('2026-12-10'); // 2:30 AM in Pakistan is still the 9th in UTC
  });
});

describe('nextClass', () => {
  const schedule = [
    { day: 'Friday', start: '13:15', end: '15:20', room: 'LR26' },
    { day: 'Wednesday', start: '09:00', end: '10:15', room: 'Lab 3' },
    { day: 'Monday', start: '14:50', end: '17:55' },
  ];
  it('finds the next slot this week', () => {
    expect(nextClass(schedule, WED)).toEqual({ day: 'Friday', start: '13:15', end: '15:20', room: 'LR26', inDays: 2 });
  });
  it('counts a class still on, or still to come today, as today', () => {
    expect(nextClass(schedule, new Date(2026, 11, 9, 8, 0))).toMatchObject({ day: 'Wednesday', inDays: 0 });
    expect(nextClass(schedule, new Date(2026, 11, 9, 10, 0))).toMatchObject({ day: 'Wednesday', inDays: 0 });
  });
  it('wraps to next week once this week is over, including today\'s finished class', () => {
    expect(nextClass([{ day: 'Wednesday', start: '09:00', end: '10:15' }], WED)).toMatchObject({ inDays: 7 });
    expect(nextClass(schedule, new Date(2026, 11, 12, 9, 0))).toMatchObject({ day: 'Monday', inDays: 2 }); // Saturday
  });
  it('takes short day names and assumes an hour when the end is missing', () => {
    expect(nextClass([{ day: 'Wed', start: '10:30' }], WED)).toMatchObject({ day: 'Wednesday', inDays: 0, end: null, room: null });
  });
  it('is null with no usable slot', () => {
    expect(nextClass([], WED)).toBeNull();
    expect(nextClass([{ day: 'Funday', start: '10:00' }, { day: 'Friday' }], WED)).toBeNull();
    expect(nextClass(undefined, WED)).toBeNull();
  });
  it('labels and dates the next class', () => {
    expect([0, 1, 2].map((inDays) => nextClassLabel({ day: 'Friday', inDays }))).toEqual(['Today', 'Tomorrow', 'Fri']);
    expect(nextClassLabel(null)).toBe('');
    expect(nextClassDate({ inDays: 2 }, WED)).toBe('2026-12-11');
    expect(nextClassDate({ inDays: 7 }, new Date(2026, 11, 28))).toBe('2027-01-04');
    expect(nextClassDate(null, WED)).toBeNull();
  });
});

describe('attendanceBeads', () => {
  it('keeps the most recent records, oldest first, one bead each', () => {
    const records = Array.from({ length: 20 }, (_, i) => ({ id: i, date: `2026-10-${String(i + 1).padStart(2, '0')}`, status: 'Present' })).reverse();
    const beads = attendanceBeads(records);
    expect(beads).toHaveLength(BEAD_LIMIT);
    expect(beads[0].date).toBe('2026-10-07');
    expect(beads[beads.length - 1].date).toBe('2026-10-20');
  });
  it('skips records without a date and copes with none', () => {
    expect(attendanceBeads([{ id: 1, status: 'Present' }, null, { id: 2, date: '2026-11-01', status: 'Absent' }])).toEqual([{ id: 2, date: '2026-11-01', status: 'Absent' }]);
    expect(attendanceBeads(undefined)).toEqual([]);
  });
});

describe('shortDate', () => {
  it('reads a date as local and writes it short', () => {
    expect(shortDate('2026-11-27')).toBe('Fri 27 Nov');
  });
  it('leaves anything else as it was', () => {
    expect([shortDate('soon'), shortDate(null)]).toEqual(['soon', '']);
  });
});

describe('attendanceState', () => {
  it('is on track at the line and above, at risk below it, unknown with no data', () => {
    expect([attendanceState(AT_RISK_BELOW), attendanceState(100), attendanceState(74), attendanceState(null)]).toEqual(['ok', 'ok', 'risk', null]);
  });
});

describe('weekSlots', () => {
  it('is Monday to Saturday with each day\'s slots by time, Sunday only when used', () => {
    const w = weekSlots([{ day: 'Friday', start: '13:15' }, { day: 'Fri', start: '09:00' }, { day: 'Tuesday', start: 'x' }]);
    expect(w.map((d) => d.day)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    expect(w[4].slots.map((s) => s.start)).toEqual(['09:00', '13:15']);
    expect(w[1].slots).toEqual([]);
    expect(weekSlots([{ day: 'Sunday', start: '10:00' }]).map((d) => d.day)).toContain('Sunday');
  });
});

describe('durationLabel', () => {
  it('says how long a class lasts', () => {
    expect([durationLabel('13:15', '15:20'), durationLabel('09:00', '09:50'), durationLabel('08:00', '09:00')]).toEqual(['2 h 5 min', '50 min', '1 h']);
  });
  it('is empty when a time is missing or the end is not after the start', () => {
    expect([durationLabel('10:00', ''), durationLabel('10:00', '09:00'), durationLabel(null, '09:00')]).toEqual(['', '', '']);
  });
});

describe('subjectFolderColors', () => {
  it("mixes the subject's own colour into the card colour", () => {
    const c = subjectFolderColors('#D6336C');
    expect(c.mark).toBe('#D6336C');
    expect(c.back).toBe('color-mix(in srgb, #D6336C 30%, rgb(var(--surface)))');
    expect(c.front).toBe('color-mix(in srgb, #D6336C 14%, rgb(var(--surface)))');
  });
  it("uses the app's coral for a missing or odd colour", () => {
    expect(subjectFolderColors(null).mark).toBe('rgb(var(--brand))');
    expect(subjectFolderColors('red').back).toContain('rgb(var(--brand))');
  });
});
