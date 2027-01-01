import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, Ellipse } from 'react-native-svg';
import { DAY_SHORT, DAYS, subjectSymbol } from '@web/components/subjects/subjectInfo';
import { subjectPalette } from '@web/components/subjects/subjectPalette';
import { fmtRange } from '@web/features/schedule/todayClasses';
import { isLabSubject } from '@web/features/subjects/subjectStats';
import { del } from '@/lib/api';
import { useAction } from '@/lib/data';
import { afterChange } from '@/lib/save';
import { attendance } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT, GUTTER, LIGHT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const GAP = 10;
const COLUMNS = 3;
const typeIcon = (s) => (isLabSubject(s) ? 'flask-conical' : 'book-open');
const credits = (n) => `${Number(n) || 0} credit hour${Number(n) === 1 ? '' : 's'}`;
// Letters as big as `size`, or smaller when the longest word would not fit in `room`.
const fit = (text, room, size, wide) => Math.min(size, room / (Math.max(...String(text).split(/\s+/).map((w) => w.length), 1) * wide));

function Chip({ on, dashed, children, onPress }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={children} selected={on} hitSlop={5}>
      <View style={{ minHeight: 34, paddingHorizontal: 14, borderRadius: 99, justifyContent: 'center', borderWidth: 1.5, borderStyle: dashed ? 'dashed' : 'solid', borderColor: on ? t.c.sageDeep : alpha(t.c.ink, 0.13), backgroundColor: on ? t.c.sage : t.c.surface }}><Txt v="label" c={on ? 'onSage' : 'muted'} maxFontSizeMultiplier={1.2} style={{ fontSize: 13 }}>{children}</Txt></View>
    </Press>
  );
}

// The picture of the open subject: its code with two orbits and an electron going round.
function Atom({ number, code, k, lab }) {
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let loop;
    let gone = false;
    AccessibilityInfo.isReduceMotionEnabled().then((quiet) => {
      if (quiet || gone) return;
      loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }));
      loop.start();
    }).catch(() => {});
    return () => { gone = true; loop?.stop(); };
  }, [turn]);
  const size = 100;
  return (
    <View style={{ width: size, height: size, borderRadius: 20, backgroundColor: k.cardBg, borderWidth: lab ? 2 : 0, borderStyle: 'dashed', borderColor: k.mid, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size - 6} height={size - 6} viewBox="-50 -50 100 100" style={{ position: 'absolute', opacity: 0.32 }}>
        <Ellipse rx={42} ry={15} fill="none" stroke={k.deep} strokeWidth={1.3} transform="rotate(-24)" /><Ellipse rx={42} ry={15} fill="none" stroke={k.deep} strokeWidth={1.3} transform="rotate(36)" />
      </Svg>
      <Animated.View style={{ position: 'absolute', width: size - 14, height: size - 14, opacity: 0.4, transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}><Svg width="100%" height="100%" viewBox="-50 -50 100 100"><Circle cx={44} cy={8} r={4} fill={k.deep} /></Svg></Animated.View>
      <Txt v="micro" c={k.deep} style={{ position: 'absolute', top: 6, left: 10, opacity: 0.75, fontFamily: FONT.bold }}>{number}</Txt>
      <Txt v="card" c={k.deep} maxFontSizeMultiplier={1} style={{ fontSize: fit(code, 88, 20, 0.66) }}>{code}</Txt>
    </View>
  );
}

function PctRing({ pct }) {
  const t = useTheme();
  const around = 2 * Math.PI * 22;
  const tone = pct == null ? 'muted' : pct < 75 ? 'focus' : pct >= 90 ? 'success' : 'warn';
  return (
    <View style={{ width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={54} height={54} viewBox="0 0 56 56" style={{ position: 'absolute' }}>
        <Circle cx={28} cy={28} r={22} fill="none" stroke={alpha(t.c.ink, 0.08)} strokeWidth={6} />
        {pct == null ? null : <Circle cx={28} cy={28} r={22} fill="none" stroke={t.c[tone]} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${(around * pct) / 100} ${around}`} transform="rotate(-90 28 28)" />}
      </Svg>
      <Txt v="micro" maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display, fontSize: 12 }}>{pct == null ? '--' : `${pct}%`}</Txt>
    </View>
  );
}

function OpenSubject({ s, number, a, onDelete }) {
  const t = useTheme();
  const k = subjectPalette(s.color);
  const lab = isLabSubject(s);
  const slots = (s.schedule || []).filter((x) => x.day).sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day));
  const pill = (text, bg, c) => <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, backgroundColor: bg }}><Txt v="micro" c={c} style={{ fontFamily: FONT.display, fontSize: 10 }}>{text}</Txt></View>;
  const line = (icon, text) => <Row style={{ gap: 7, alignItems: 'flex-start' }}><View style={{ paddingTop: 3 }}><Icon name={icon} size={14} c={t.scheme === 'dark' ? k.mid : k.deep} /></View><Txt v="label" style={{ flex: 1, fontSize: 13 }}>{text}</Txt></Row>;
  return (
    <Folder color={s.color} plain icon={typeIcon(s)} label={`Open · ${subjectSymbol(s)}`} style={{ gap: 14 }}>
      <Row style={{ gap: 13, alignItems: 'flex-start' }}>
        <Atom number={number} code={subjectSymbol(s)} k={k} lab={lab} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>{pill(lab ? 'LAB' : 'THEORY', k.cardBg, k.deep)}{pill(`${Number(s.creditHours) || 0} CR`, alpha(t.c.ink, 0.07), 'muted')}</Row>
          <FTxt v="mid" style={{ fontSize: 18, lineHeight: 22 }}>{s.name}</FTxt>
          {line('user', s.instructor || 'No teacher added')}
          {line('award', `${credits(s.creditHours)}${s.targetGrade ? ` · Target ${s.targetGrade}` : ''}`)}
        </View>
      </Row>
      <View style={{ gap: 6 }}>
        <Txt v="overline" c="muted" style={{ fontFamily: FONT.display, fontSize: 11 }}>EVERY WEEK</Txt>
        {slots.length ? (
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            {slots.map((x, i) => (
              <Row key={i} style={{ gap: 6, maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: k.cardBg }}>
                <Icon name="clock" size={13} c={k.deep} /><Txt v="caption" c={k.ink} style={{ flexShrink: 1, fontFamily: FONT.bold }}>{`${DAY_SHORT[x.day]} ${fmtRange(x.start, x.end)}`}</Txt>
                {x.room ? <><Icon name="map-pin" size={13} c={k.deep} /><Txt v="caption" c={k.ink} style={{ flexShrink: 1, fontFamily: FONT.display }}>{x.room}</Txt></> : null}
              </Row>
            ))}
          </Row>
        ) : <FTxt>No class times set</FTxt>}
      </View>
      <Row style={{ gap: 8 }}>
        <PctRing pct={a.pct} />
        <Txt v="caption" c="muted" center style={{ flex: 1, fontFamily: FONT.bold }}>{a.held ? `${a.attended} of ${a.held} attended` : 'Nothing marked yet'}</Txt>
        <Button size="sm" icon="arrow-up-right" tight onPress={() => router.push(`/subject/${s.id}`)}>Open</Button>
        <RoundButton icon="pencil" label={`Edit ${s.name}`} onPress={() => router.push(`/subject/edit?id=${s.id}`)} />
        <RoundButton icon="trash-2" label={`Delete ${s.name}`} onPress={onDelete} />
      </Row>
    </Folder>
  );
}

function TileCard({ s, number, a, on, faded, width, onPress }) {
  const t = useTheme();
  const k = subjectPalette(s.color);
  const lab = isLabSubject(s);
  const code = subjectSymbol(s);
  const room = width - 22;
  const name = fit(s.name, room, 11, 0.6);
  const meets = Math.min(5, (s.schedule || []).filter((x) => x.day).length);
  return (
    <Press onPress={onPress} selected={on} label={`${code} ${s.name}, attendance ${a.pct == null ? 'not marked yet' : `${a.pct} percent`}. ${on ? 'Open the subject' : 'Show above'}`} style={{ width, opacity: faded ? 0.32 : 1 }}>
      <View style={{ flexGrow: 1, minHeight: width, padding: 8, borderRadius: 20, justifyContent: 'space-between', gap: 5, backgroundColor: k.cardBg, borderWidth: on ? 4 : 2, margin: on ? -2 : 0, borderStyle: lab && !on ? 'dashed' : 'solid', borderColor: lab || on ? k.mid : k.cardBg, boxShadow: `0 6px 12px -8px ${alpha(t.c.shadowColor, 0.7)}` }}>
        <Row style={{ gap: 3 }}><Txt v="micro" c={k.deep} maxFontSizeMultiplier={1.1} style={{ flex: 1, opacity: 0.7, fontFamily: FONT.bold }}>{number}</Txt><Icon name={typeIcon(s)} size={12} c={k.deep} />{Array.from({ length: meets }, (_, i) => <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: k.mid }} />)}</Row>
        <View><Txt v="card" c={k.deep} center maxFontSizeMultiplier={1} style={{ fontSize: fit(code, room, 17, 0.68), lineHeight: 21 }}>{code}</Txt><Txt v="micro" c={k.ink} center maxFontSizeMultiplier={1.1} style={{ fontSize: name, lineHeight: name * 1.3 }}>{s.name}</Txt></View>
        <View style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}><Txt v="micro" c={k.deep} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display, fontSize: 10.5 }}>{`${Number(s.creditHours) || 0} cr`}</Txt><Txt v="micro" c={a.below ? LIGHT.c.focusInk : k.deep} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display, fontSize: 10.5 }}>{a.pct == null ? '--' : `${a.pct}%`}</Txt></Row>
          <View style={{ height: 4, borderRadius: 4, overflow: 'hidden', backgroundColor: k.tile }}><View style={{ width: `${a.pct || 0}%`, height: 4, borderRadius: 4, backgroundColor: k.mid }} /></View>
        </View>
      </View>
    </Press>
  );
}

// The website's table: every subject a tile, like the elements, and one of them open in a folder above.
// A tap on a tile opens it there; a tap on the open one goes to its page.
export default function SubjectTable({ subjects, rowOf }) {
  const width = Math.min(useWindowDimensions().width, 640) - 2 * GUTTER;
  const toast = useToast();
  const [openId, setOpenId] = useState(null);
  const [filter, setFilter] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const index = Math.max(0, subjects.findIndex((s) => s.id === openId));
  const open = subjects[index];
  const remove = useAction(async () => { await del(`/subjects/${open.id}`); setDeleting(false); setOpenId(null); afterChange(); toast('Subject deleted'); });
  const meets = (s, day) => (s.schedule || []).some((x) => x.day === day);
  const shows = (s) => !filter || (filter === 'Theory' ? !isLabSubject(s) : filter === 'Labs' ? isLabSubject(s) : meets(s, filter));
  const filters = [...(subjects.some((s) => !isLabSubject(s)) ? ['Theory'] : []), ...(subjects.some(isLabSubject) ? ['Labs'] : []), ...DAYS.filter((d) => subjects.some((s) => meets(s, d)))];
  const tile = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);
  const rows = [];
  for (let i = 0; i < subjects.length; i += COLUMNS) rows.push(subjects.slice(i, i + COLUMNS));
  return (
    <>
      <Row style={{ flexWrap: 'wrap', gap: 8 }}>{filters.map((x) => <Chip key={x} on={x === filter} dashed={x === 'Labs'} onPress={() => setFilter(x === filter ? null : x)}>{DAY_SHORT[x] || x}</Chip>)}</Row>
      <OpenSubject key={open.id} s={open} number={index + 1} a={attendance(rowOf(open))} onDelete={() => setDeleting(true)} />
      <View style={{ gap: GAP }}>
        {rows.map((row, r) => (
          <Row key={row[0].id} style={{ gap: GAP, alignItems: 'stretch' }}>
            {row.map((s, i) => <TileCard key={s.id} s={s} number={r * COLUMNS + i + 1} a={attendance(rowOf(s))} on={s === open} faded={!shows(s)} width={tile} onPress={() => (s === open ? router.push(`/subject/${s.id}`) : setOpenId(s.id))} />)}
          </Row>
        ))}
      </View>
      <Txt v="caption" c="muted" center>Tap a subject to open it above, and again to go to its page. Dots are classes a week, the bar is attendance, dashed edges are labs.</Txt>
      <ConfirmDelete open={deleting} onClose={() => setDeleting(false)} title={`Delete ${open.name}?`} text="Its classes, grades and attendance go with it. This cannot be undone." onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
    </>
  );
}
