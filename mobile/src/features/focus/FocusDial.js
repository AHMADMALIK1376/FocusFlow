import React, { useRef, useState } from 'react';
import { Platform, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { PRESETS } from '@web/features/focus/focusStats';
import { minuteAt, partsOf, withPart } from '@/lib/focusPage';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from '@/ui/bits';
import { RoundButton } from '@/ui/Button';
import Clay from '@/ui/Clay';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

const two = (n) => String(n).padStart(2, '0');
const PARTS = [['h', 'H', 'Hours'], ['m', 'M', 'Minutes'], ['s', 'S', 'Seconds']];

function TimeBox({ letter, name, value, hot, editable, onFocus, onChange, inputRef }) {
  const t = useTheme();
  const [typed, setTyped] = useState(null); // only while it is being typed
  const ink = t.c[hot ? 'onBrand' : 'onSage'];
  const text = { position: 'relative', fontFamily: FONT.display, fontSize: 22, lineHeight: 27, color: ink, textAlign: 'center' };
  return (
    <Clay fill={hot ? 'coral' : 'sageBtn'} shadow={hot ? 'clayBrand' : 'neuSm'} radius={28} style={{ width: 64, height: 56, justifyContent: 'center' }}>
      {editable ? (
        <TextInput ref={inputRef} accessibilityLabel={name} keyboardType="number-pad" maxLength={2} selectTextOnFocus maxFontSizeMultiplier={1.1} selectionColor={t.c.ring}
          value={typed ?? two(value)} onFocus={() => { setTyped(two(value)); onFocus(); }} onBlur={() => setTyped(null)} onChangeText={(v) => { setTyped(v); onChange(v); }}
          style={[text, { width: 64, height: 56, padding: 0, lineHeight: undefined, textAlignVertical: 'center' }, Platform.OS === 'web' && { outlineStyle: 'none' }]} />
      ) : <Txt style={text} maxFontSizeMultiplier={1.1}>{two(value)}</Txt>}
      <Txt v="micro" c={ink} maxFontSizeMultiplier={1} style={{ position: 'absolute', right: 11, bottom: 5, fontSize: 9, lineHeight: 11, fontFamily: FONT.display }} accessible={false}>{letter}</Txt>
    </Clay>
  );
}

// The website's dial, drawn in a square of 240: a ring of 60 minutes with a knob that can be dragged, and play in the middle.
const C = 120;
const RING = 54;
const polar = (r, deg) => { const a = (deg * Math.PI) / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)]; };

function Face({ seconds, size }) {
  const t = useTheme();
  const part = Math.min(0.9999, seconds / 3600);
  const deg = part * 360;
  const [kx, ky] = polar(RING, deg);
  const number = (n, r, props) => { const [x, y] = polar(r, n * 6); return <SvgText key={n} x={x} y={y + props.fontSize * 0.36} textAnchor="middle" fontFamily={FONT.heavy} {...props}>{n}</SvgText>; };
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      {Array.from({ length: 60 }, (_, i) => {
        const big = i % 5 === 0;
        const [x1, y1] = polar(big ? 80 : 82, i * 6);
        const [x2, y2] = polar(big ? 93 : 90, i * 6);
        return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i <= part * 60 + 0.001 ? t.c.brand : alpha(t.c.ink, 0.18)} strokeWidth={big ? 2.4 : 1.4} strokeLinecap="round" />;
      })}
      <G>{[5, 10, 20, 25, 35, 40, 50, 55].map((n) => number(n, 70, { fontSize: 9, fill: t.c.muted, fontFamily: FONT.bold }))}</G>
      <G>{[0, 15, 30, 45].map((n) => number(n, 105, { fontSize: 15, fill: t.c.ink, fontFamily: FONT.display }))}</G>
      <Circle cx={C} cy={C} r={RING} fill="none" stroke={alpha(t.c.brand, 0.15)} strokeWidth={9} />
      {part > 0.001 ? <Path d={`M ${C} ${C - RING} A ${RING} ${RING} 0 ${deg > 180 ? 1 : 0} 1 ${kx} ${ky}`} fill="none" stroke={t.c.brand} strokeWidth={9} strokeLinecap="round" /> : null}
      <Circle cx={kx} cy={ky} r={12} fill={t.c.sage} stroke={t.c.surface} strokeWidth={2} />
      <SvgText x={kx} y={ky + 3.2} textAnchor="middle" fontSize={9} fontFamily={FONT.heavy} fill={t.c.onSage}>M</SvgText>
    </Svg>
  );
}

// state: Ready, Running or Paused. Only a ready clock can be set. onChange(seconds).
export default function FocusDial({ seconds, state, onChange, onPlay, onReset }) {
  const t = useTheme();
  const minutesBox = useRef(null);
  const [hot, setHot] = useState('m');
  const editable = state === 'Ready';
  const size = Math.min(280, useWindowDimensions().width - 56);
  const parts = partsOf(seconds);
  const unit = size / 240;
  const from = (e) => [e.nativeEvent.locationX - size / 2, e.nativeEvent.locationY - size / 2];
  const onRing = (e) => { const [x, y] = from(e); return editable && Math.abs(Math.hypot(x, y) - RING * unit) < 18 * unit; };
  const drag = (e) => { setHot('m'); onChange(withPart(seconds, 'm', minuteAt(...from(e)))); };
  const play = { Ready: 'Start', Running: 'Pause', Paused: 'Carry on' }[state];
  return (
    <View style={{ alignItems: 'center', gap: 8 }}>
      <Row style={{ gap: 8 }}>
        {PARTS.map(([part, letter, name], i) => (
          <React.Fragment key={part}>
            {i ? <Txt v="card" c="muted" maxFontSizeMultiplier={1}>:</Txt> : null}
            <TimeBox letter={letter} name={name} value={parts[part]} hot={(editable ? hot : 'm') === part} editable={editable} inputRef={part === 'm' ? minutesBox : undefined}
              onFocus={() => setHot(part)} onChange={(v) => onChange(withPart(seconds, part, v))} />
          </React.Fragment>
        ))}
      </Row>
      <View style={{ width: size, height: size, marginVertical: 4 }}>
        <View pointerEvents="none" accessible accessibilityRole="timer" accessibilityLabel={`${parts.h ? `${parts.h} hours, ` : ''}${parts.m} minutes, ${parts.s} seconds`}><Face seconds={seconds} size={size} /></View>
        {/* Taking the touch here also keeps the page from scrolling while the knob is dragged. */}
        <View style={{ position: 'absolute', width: size, height: size }} onStartShouldSetResponder={onRing} onResponderGrant={(e) => { drag(e); return true; }} onResponderMove={drag} onResponderTerminationRequest={() => false} />
        <Press onPress={onPlay} label={play} scale={0.95} style={{ position: 'absolute', left: size / 2 - 30 * unit, top: size / 2 - 30 * unit }}>
          <View style={{ width: 60 * unit, height: 60 * unit, borderRadius: 30 * unit, backgroundColor: t.c.brand }}>
            <Svg width="100%" height="100%" viewBox="90 90 60 60">
              {state === 'Running'
                ? <Path d="M114 112V128M126 112V128" stroke={t.c.onBrand} strokeWidth={6} strokeLinecap="round" />
                : <Path d="M113 108L134 120L113 132Z" fill={t.c.onBrand} stroke={t.c.onBrand} strokeWidth={3} strokeLinejoin="round" />}
            </Svg>
          </View>
        </Press>
      </View>
      <Row style={{ alignSelf: 'stretch', justifyContent: 'space-between', gap: 6 }}>
        <RoundButton icon="pencil" label="Type the minutes" fill="sageBtn" c="onSage" size={42} disabled={!editable} onPress={() => minutesBox.current?.focus()} />
        <Row style={{ flex: 1, flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {PRESETS.map((m) => {
            const on = editable && seconds === m * 60;
            return (
              <Press key={m} onPress={() => onChange(m * 60)} disabled={!editable} selected={on} label={`${m} minutes`} hitSlop={5}>
                <View style={{ minHeight: 34, paddingHorizontal: 9, borderRadius: 99, justifyContent: 'center', borderWidth: 1.5, borderColor: on ? alpha(t.c.brand, 0.5) : 'transparent', backgroundColor: on ? mix(t.c.brand, t.c.surface, 0.16) : t.c.surface2 }}>
                  <Txt v="caption" c={on ? 'brandInk' : 'mutedInk'} maxFontSizeMultiplier={1.15} style={{ fontFamily: FONT.display }}>{`${m} min`}</Txt>
                </View>
              </Press>
            );
          })}
        </Row>
        <RoundButton icon="rotate-ccw" label={editable ? 'Back to 25 minutes' : 'Stop and save'} fill="coral" c="onBrand" size={42} onPress={onReset} />
      </Row>
    </View>
  );
}
