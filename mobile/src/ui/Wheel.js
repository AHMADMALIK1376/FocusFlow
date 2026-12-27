// Turning wheels, as on a phone's own alarm: the row in the middle is the chosen one.
import React, { useEffect, useRef } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { FONT } from '@/theme/tokens';
import { mix } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Press from './Press';
import { Row } from './bits';
import Txt from './Txt';

const H = 58;

function Wheel({ label, list, value, onChange, size = 40, c = 'ink', flex = 1 }) {
  const ref = useRef(null);
  const at = Math.max(0, list.findIndex((x) => x.value === value));
  const go = (i) => { if (list[i]) { ref.current?.scrollTo({ y: i * H, animated: true }); onChange(list[i].value); } };
  return (
    <View style={{ flex, height: H * 3 }} accessible role="slider" aria-label={label} accessibilityValue={{ text: list[at].label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => go(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
      <ScrollView ref={ref} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={H} decelerationRate="fast" contentContainerStyle={{ paddingVertical: H }}
        contentOffset={{ x: 0, y: at * H }} onLayout={() => ref.current?.scrollTo({ y: at * H, animated: false })} scrollEventThrottle={32}
        onScroll={(e) => { const x = list[Math.round(e.nativeEvent.contentOffset.y / H)]; if (x && x.value !== value) onChange(x.value); }}>
        {list.map((x, i) => (
          <Press key={x.value} onPress={() => go(i)} label={x.label} scale={1}>
            <View style={{ height: H, alignItems: 'center', justifyContent: 'center' }}>
              <Txt c={i === at ? c : 'muted'} maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontFamily: FONT.display, fontSize: i === at ? size : size * 0.6, lineHeight: H, opacity: i === at ? 1 : 0.62 }}>{x.label}</Txt>
            </View>
          </Press>
        ))}
      </ScrollView>
    </View>
  );
}

// The band behind the chosen row.
function Wheels({ children }) {
  const t = useTheme();
  return (
    <Row style={{ gap: 4 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: H - 2, height: H + 4, borderRadius: 22, backgroundColor: mix(t.c.brand, t.c.surface, 0.13) }} />
      {children}
    </Row>
  );
}

const two = (n) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
const MINUTES = Array.from({ length: 60 }, (_, i) => ({ value: i, label: two(i) }));
const HALVES = [{ value: 'AM', label: 'AM' }, { value: 'PM', label: 'PM' }];

// value: 'HH:MM'
export function TimeWheels({ value, onChange }) {
  const narrow = useWindowDimensions().width < 350;
  const [h, m] = value.split(':').map(Number);
  const time = { hour: h % 12 || 12, minute: m, half: h < 12 ? 'AM' : 'PM' };
  const now = useRef(time); // the wheels can turn at the same time, so each reads the newest time
  useEffect(() => { now.current = time; });
  const set = (patch) => {
    const x = { ...now.current, ...patch };
    now.current = x;
    onChange(`${two((x.hour % 12) + (x.half === 'PM' ? 12 : 0))}:${two(x.minute)}`);
  };
  const size = narrow ? 36 : 42;
  return (
    <Wheels>
      <Wheel label="Hour" list={HOURS} value={time.hour} onChange={(hour) => set({ hour })} size={size} />
      <Txt style={{ fontFamily: FONT.display, fontSize: 34, lineHeight: 42 }} maxFontSizeMultiplier={1}>:</Txt>
      <Wheel label="Minute" list={MINUTES} value={m} onChange={(minute) => set({ minute })} size={size} />
      <Wheel label="Morning or evening" list={HALVES} value={time.half} onChange={(half) => set({ half })} size={narrow ? 26 : 30} c="brandInk" />
    </Wheels>
  );
}

const SHORT = Array.from({ length: 12 }, (_, i) => ({ value: i * 5, label: String(i * 5) }));
const LONG = [1, 2, 3, 4, 5, 6, 8, 10, 12, 24, 48].map((n) => ({ value: n * 60, label: String(n) }));
const UNITS = [{ value: 'minutes', label: 'minutes' }, { value: 'hours', label: 'hours' }];
const nearest = (list, value) => list.reduce((a, b) => (Math.abs(b.value - value) < Math.abs(a.value - value) ? b : a)).value;

// value: minutes, from 0 up to two days
export function LengthWheels({ value, onChange }) {
  const unit = value >= 60 ? 'hours' : 'minutes';
  const list = unit === 'hours' ? LONG : SHORT;
  return (
    <Wheels>
      <Wheel key={unit} label="Number" list={list} value={nearest(list, value)} onChange={onChange} size={42} />
      <Wheel label="Minutes or hours" list={UNITS} value={unit} onChange={(u) => onChange(u === 'hours' ? 60 : 10)} size={26} c="brandInk" flex={1.4} />
    </Wheels>
  );
}
