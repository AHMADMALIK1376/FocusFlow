import { Easing } from 'react-native';
import { swing, track } from '@/lib/keyframes';
import { FLO_LAYERS, floXml } from '@/ui/floArt';

test('a track passes through every key, in order, and curves between them', () => {
  const keys = [[0, 0], [10, 100], [20, 100], [40, 0]];
  const { inputRange, outputRange } = track(keys, Easing.bezier(0.42, 0, 0.58, 1));
  for (const [at, value] of keys) expect(outputRange[inputRange.indexOf(at)]).toBe(value);
  expect([...inputRange].sort((a, b) => a - b)).toEqual(inputRange);
  expect(outputRange[inputRange.indexOf(2.5)]).toBeLessThan(25); // starts slowly
});

test('a track of turns has its unit, and a straight one has only its keys', () => {
  expect(track([[0, -30], [14, 10]], Easing.linear, 'deg')).toMatchObject({ inputRange: [0, 14], outputRange: ['-30deg', '10deg'] });
});

test('a swing goes back and forth until the end', () => {
  expect(swing(-6, 6, 10, 30)).toEqual([[0, -6], [10, 6], [20, -6], [30, 6]]);
});

test("the opening screen's Flo has the same parts as Flo on the pages", () => {
  const inside = (xml) => xml.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const { body, tuft, face, eyes } = FLO_LAYERS;
  for (const part of [body, tuft, eyes]) expect(floXml('hello')).toContain(inside(part));
  expect(face).toContain('M186 276q14 12 28 0');
});
