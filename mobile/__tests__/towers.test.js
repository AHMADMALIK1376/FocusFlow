import { slabLayout, towerFaces, VIEWS, weeksInView, yearOfDays } from '@web/features/attendance/skylineYear';
import { corners, towerAt } from '@/lib/towers';

const rows = { '2026-10-08': { present: 3, late: 0, absent: 0 }, '2026-10-05': { present: 1, late: 0, absent: 0 } };
const all = yearOfDays(rows, {}, 2026, new Date(2026, 10, 10));
const { cells, maxTowerH } = weeksInView(all, { start: 38, end: 46 });
const at = (key) => { const { oX, oY } = slabLayout(VIEWS[key], 8, maxTowerH); return cells.map((c) => ({ key: c.key, ...towerFaces(c, VIEWS[key], oX, oY) })); };
const middle = (t) => [(t.top[0][0] + t.top[2][0]) / 2, (t.top[0][1] + t.top[2][1]) / 2];

test.each(['iso', 'top'])('a tap finds the day under it from the %s camera', (view) => {
  const towers = at(view);
  for (const day of ['2026-10-08', '2026-10-05', '2026-09-20']) expect(towerAt(towers, ...middle(towers.find((t) => t.key === day)), 10).key).toBe(day);
});
test('a tap on the side of a tower is that tower, and one far away is none', () => {
  const towers = at('iso');
  const [x, y] = middle(towers.find((t) => t.key === '2026-10-08'));
  expect(towerAt(towers, x, y + 25, 10).key).toBe('2026-10-08');
  expect(towerAt(towers, -200, -200, 10)).toBeNull();
});
test('corners', () => expect(corners('1.5,2 3,4')).toEqual([[1.5, 2], [3, 4]]));
