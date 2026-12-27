import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { colorOf } from '@web/features/exams/deadlineSkyline';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { countdown, daysUntil, parseYmd } from '@/lib/dates';
import { minutesText, roomText } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { CheckDot, Row } from '@/ui/bits';
import { RoundButton } from '@/ui/Button';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

const two = (n) => Math.round(n).toString(16).padStart(2, '0');
// The colour of a kind (exam, quiz, project...), the same as in the towers.
export const typeColour = (type) => `#${colorOf(type).map(two).join('')}`;
export const dateLabel = (iso) => parseYmd(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// One exam or deadline: a tick box, an edge in the subject's colour, what and where it is, how long is left, edit and delete.
export default function ExamItem({ x, now, onTick, onOpen, onDelete }) {
  const t = useTheme();
  const n = daysUntil(x.date, now);
  const tone = x.isDone ? 'muted' : n < 0 ? 'focusInk' : n === 0 ? 'brandInk' : n <= 3 ? 'warnInk' : 'ink';
  const meta = [x.subjectName || 'General', roomText(x.location), x.duration ? minutesText(Number(x.duration)) : null].filter(Boolean).join(' · ');
  return (
    <Row style={{ gap: 10, borderRadius: 18, paddingVertical: 11, paddingLeft: 14, paddingRight: 8, backgroundColor: t.c.surface, boxShadow: t.shadow.neuSm }}>
      <View style={{ position: 'absolute', left: 0, top: 12, bottom: 12, width: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: x.subjectColor || alpha(t.c.ink, 0.2) }} />
      <CheckDot size={26} on={x.isDone} label={`${x.title}, done`} onPress={() => onTick(x)} />
      <Press onPress={() => onOpen(x)} label={`${x.title}, ${meta}, ${x.isDone ? 'done' : countdown(x.date, now)}`} scale={0.985} style={{ flex: 1, minWidth: 0 }}>
        <Row style={{ flexWrap: 'wrap', columnGap: 7, rowGap: 2 }}>
          <Txt v="label" c={x.isDone ? 'muted' : 'ink'} style={[{ flexShrink: 1, fontFamily: FONT.display, fontSize: 15 }, x.isDone && { textDecorationLine: 'line-through' }]}>{x.title}</Txt>
          {x.type ? <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 99, backgroundColor: alpha(typeColour(x.type), 0.22) }}><Txt v="micro" maxFontSizeMultiplier={1.2} style={{ fontFamily: FONT.bold }}>{x.type}</Txt></View> : null}
        </Row>
        <Txt v="caption" c="muted">{meta}</Txt>
        {x.notes ? <Txt v="caption" c="muted">{x.notes}</Txt> : null}
        <Row style={{ flexWrap: 'wrap', columnGap: 7, marginTop: 3 }}>
          <Txt v="caption" c={tone} style={{ fontFamily: FONT.display }}>{x.isDone ? 'Done' : countdown(x.date, now)}</Txt>
          <Txt v="caption" c="muted">{[dateLabel(x.date), fmt12(x.time)].filter(Boolean).join(' · ')}</Txt>
        </Row>
      </Press>
      <View style={{ gap: 6 }}>
        <RoundButton icon="pencil" size={34} c="muted" label={`Edit ${x.title}`} onPress={() => router.push(`/deadline?id=${x.id}`)} />
        <RoundButton icon="trash-2" size={34} c="focusInk" label={`Delete ${x.title}`} onPress={() => onDelete(x)} />
      </View>
    </Row>
  );
}
