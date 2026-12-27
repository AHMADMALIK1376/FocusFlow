import { box, deadlineSkyline, keyOf, RANGE, UNIT_H } from '@web/features/exams/deadlineSkyline';
import { towerAt } from '@/lib/deadlineTowers';

const now = new Date(2026, 10, 10, 9);
const { cells } = deadlineSkyline([{ id: 1, date: '2026-11-12', type: 'Exam' }, { id: 2, date: '2026-11-12', type: 'Quiz' }, { id: 3, date: '2026-12-01', type: 'Project' }], now, RANGE.narrow);
const topOf = (iso) => { const c = cells.find((x) => keyOf(x.date) === iso); const p = box(c.w, c.d, 0, c.list.length * UNIT_H).top.split(' ').map((q) => q.split(',').map(Number)); return [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]; };

test('a tap finds the tower under it, or the nearest one within a finger', () => {
  const [x, y] = topOf('2026-11-12');
  expect(keyOf(towerAt(cells, x, y).date)).toBe('2026-11-12');
  expect(keyOf(towerAt(cells, x, y + 20).date)).toBe('2026-11-12'); // on its side
  const [a, b] = topOf('2026-12-01');
  expect(keyOf(towerAt(cells, a + 15, b - 4).date)).toBe('2026-12-01');
  expect(towerAt(cells, a + 80, b - 60)).toBeNull();
});
