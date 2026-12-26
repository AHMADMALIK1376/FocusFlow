import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import Icon from './Icon';

const CAP = 'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z';

// lucide's icons filled in, for the open tab: `on` is the colour, `off` the bar behind it.
const FILLED = {
  house: (on, off) => (
    <>
      <Path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill={on} stroke={on} />
      <Path d="M12 14.5v3" stroke={off} />
    </>
  ),
  'graduation-cap': (on, off) => (
    <>
      <Path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5M22 10v6" fill={on} stroke={on} />
      <Path d={CAP} stroke={off} strokeWidth={4} />
      <Path d={CAP} fill={on} />
    </>
  ),
  'calendar-days': (on, off) => (
    <>
      <Rect x={3} y={4} width={18} height={18} rx={2} fill={on} stroke={on} />
      <Path d="M8 2v4M16 2v4" stroke={on} />
      <Path d="M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01" stroke={off} />
    </>
  ),
  'trending-up': (on) => <Path d="M16 7h6v6M22 7l-8.5 8.5-5-5L2 17" stroke={on} strokeWidth={3} />, // a line has nothing to fill, so it gets thicker
};

export default function TabIcon({ name, on, size = 22 }) {
  const { c } = useTheme();
  if (!on) return <Icon name={name} size={size} />;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">{FILLED[name](c.brandInk, c.surface)}</Svg>;
}
