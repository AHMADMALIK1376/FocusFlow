import { Easing } from 'react-native';

// CSS keyframes for React Native. `keys` is [[percent, value], ...]; the easing runs between each two keys, as in CSS.
// The result goes to `clock.interpolate(...)`, where the clock counts in percent. The curves are given as short straight
// steps, because the phone's own animation driver takes no easing here.
const STEPS = 8;

export function track(keys, ease = Easing.linear, unit = '') {
  const input = [];
  const output = [];
  const add = (at, value) => { input.push(at); output.push(unit ? `${value}${unit}` : value); };
  keys.forEach(([at, value], i) => {
    const next = keys[i + 1];
    add(at, value);
    if (!next || next[1] === value || ease === Easing.linear) return;
    for (let s = 1; s < STEPS; s += 1) add(at + ((next[0] - at) * s) / STEPS, value + (next[1] - value) * ease(s / STEPS));
  });
  return { inputRange: input, outputRange: output, extrapolate: 'clamp' };
}

// Back and forth between two values, `every` percent for each way, up to `until`.
export const swing = (from, to, every, until) => Array.from({ length: Math.ceil(until / every) + 1 }, (_, i) => [i * every, i % 2 ? to : from]);
