import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { Flo } from './bits';

const Ball = ({ top, right, size, color, opacity = 1 }) => (
  <View style={{ position: 'absolute', top, right, width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity }} />
);
const Corner = ({ children }) => <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, left: 0, height: 320 }}>{children}</View>;
const Buddy = ({ top, pose }) => (pose ? <View style={{ position: 'absolute', top: top + 22, right: 20 }}><Flo pose={pose} size={104} /></View> : null);

// The soft circles in the top right corner of the entry, set-up and scanner screens, with Flo beside them.
// bare: only the big circle. tone: 'sage' | 'sun' | 'coral' ("Check what we found").
export default function Decor({ tone = 'sage', pose, bare }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  if (tone === 'coral') return <Corner><Ball top={insets.top - 100} right={-80} size={250} color={t.c.heroStart} /><Ball top={insets.top + 132} right={34} size={44} color={t.c.sage} /><Ball top={insets.top + 100} right={104} size={22} color={t.c.sunEnd} /><Buddy top={insets.top} pose={pose} /></Corner>;
  const sun = tone === 'sun';
  const y = insets.top;
  return (
    <Corner>
      <Ball top={y - 80} right={-70} size={220} color={sun ? t.c.sunEnd : t.c.sageLight} opacity={sun ? 0.5 : 1} />
      {bare ? null : <Ball top={y + 128} right={44} size={22} color={sun ? t.c.sage : t.c.sunEnd} />}
      {bare ? null : <Ball top={y + 98} right={pose ? 112 : 96} size={11} color={sun ? t.c.sageDeep : t.c.brand} opacity={0.8} />}
      <Buddy top={y} pose={pose} />
    </Corner>
  );
}
