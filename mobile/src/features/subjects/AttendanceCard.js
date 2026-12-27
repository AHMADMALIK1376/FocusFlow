import React, { useState } from 'react';
import { View } from 'react-native';
import { attendanceBeads } from '@web/features/subjects/subjectHub';
import { useMark } from '@/features/AttendanceSheet';
import { del } from '@/lib/api';
import { useAction } from '@/lib/data';
import { dayName, MONTHS, parseYmd, SHORT, ymd } from '@/lib/dates';
import { afterChange } from '@/lib/save';
import { attendance } from '@/lib/study';
import { mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, EmptyState, Row } from '@/ui/bits';
import { RoundButton } from '@/ui/Button';
import { DateField } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const ANSWERS = [
  { status: 'Present', label: 'Present', icon: 'check', dot: 'success', ink: 'successInk' },
  { status: 'Absent', label: 'Absent', icon: 'x', dot: 'focus', ink: 'focusInk' },
  { status: 'Late', label: 'Late', icon: 'clock', dot: 'warn', ink: 'warnInk' },
  { status: 'Cancelled', label: 'Not held', icon: 'minus', dot: 'shade', ink: 'mutedInk' },
];
const EXCUSED = { label: 'Excused', dot: 'shade', ink: 'mutedInk' };
const answerOf = (status) => ANSWERS.find((x) => x.status === status) || EXCUSED;
const SHOWN = 4;

// "Fri 18 Dec"
export const shortDay = (s) => { const d = parseYmd(s); return d ? `${SHORT[dayName(d)]} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}` : ''; };
const Small = ({ children }) => <Txt v="overline" c="muted" style={{ flexShrink: 1, fontFamily: FONT.display, fontSize: 11, textTransform: 'uppercase' }}>{children}</Txt>;

// A subject's attendance: mark any day, a bead for each class, and the latest answers. nextDate: the day of the next class.
export default function AttendanceCard({ subject, one, nextDate, now }) {
  const t = useTheme();
  const toast = useToast();
  const today = ymd(now);
  const [date, setDate] = useState(today);
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState(null);
  const mark = useMark();
  const remove = useAction(async () => { await del(`/subject-attendance/records/${removing.id}`); setRemoving(null); afterChange(); toast('Removed'); });
  const records = [...(one?.records || [])].sort((a, b) => b.date.localeCompare(a.date));
  const sum = one?.summary || {};
  const a = attendance(sum);
  const early = date > today;
  const saved = records.find((r) => r.date === date)?.status;
  const hasNext = nextDate && !records.some((r) => r.date === nextDate);
  const good = a.pct != null && !a.below;
  const bead = { width: 22, height: 22, borderRadius: 11 };
  const next = { borderWidth: 2, borderColor: t.c.brand };
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 9 }}>
        <Txt v="card" accessibilityRole="header">Attendance</Txt>
        <View style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 99, backgroundColor: mix(t.c[a.pct == null ? 'ink' : good ? 'success' : 'focus'], t.c.surface, a.pct == null ? 0.08 : 0.15) }}>
          <Txt v="caption" c={a.pct == null ? 'mutedInk' : good ? 'successInk' : 'focusInk'} style={{ fontFamily: FONT.bold }}>{a.pct == null ? 'Not marked yet' : `${a.pct}% · ${sum.present || 0} present · ${sum.absent || 0} absent · ${sum.late || 0} late`}</Txt>
        </View>
      </View>
      <View style={{ gap: 8, padding: 9, borderRadius: 20, backgroundColor: t.c.surface2 }}>
        <DateField value={date} onChange={(x) => x && setDate(x)} />
        {[ANSWERS.slice(0, 2), ANSWERS.slice(2)].map((pair) => (
          <Row key={pair[0].status} style={{ gap: 8 }}>
            {pair.map((x) => {
              const on = saved === x.status;
              return (
                <Press key={x.status} style={{ flex: 1 }} disabled={mark.busy || early} selected={on} label={`${x.label} on ${shortDay(date)}`} onPress={() => mark.run({ subjectId: subject.id, date, status: x.status, before: saved })}>
                  <Row style={{ minHeight: 44, gap: 6, paddingHorizontal: 6, justifyContent: 'center', borderRadius: 14, backgroundColor: on ? mix(t.c[x.dot], t.c.surface, 0.2) : t.c.surface, borderWidth: 2, borderColor: on ? t.c[x.dot] : 'transparent' }}><Icon name={x.icon} size={16} c={x.ink} /><Txt v="label" c={x.ink} style={{ flexShrink: 1, fontFamily: FONT.displaySemi, fontSize: 14.5 }}>{x.label}</Txt></Row>
                </Press>
              );
            })}
          </Row>
        ))}
        {early ? <Txt v="caption" c="muted">This day has not come yet</Txt> : null}
        {mark.error ? <Txt v="caption" c="focusInk" accessibilityLiveRegion="polite">{mark.error}</Txt> : null}
      </View>
      {records.length ? (
        <>
          <View style={{ gap: 8 }}>
            <Small>Recent classes · one bead per class</Small>
            <Row style={{ flexWrap: 'wrap', gap: 7 }}>
              {attendanceBeads(records).map((b) => <View key={b.id || b.date} accessible accessibilityLabel={`${shortDay(b.date)}, ${answerOf(b.status).label}`} style={[bead, { backgroundColor: t.c[answerOf(b.status).dot] }]} />)}
              {hasNext ? <View accessible accessibilityLabel={`Next class ${shortDay(nextDate)}`} style={[bead, next]} /> : null}
            </Row>
            <Row style={{ flexWrap: 'wrap', columnGap: 13, rowGap: 3 }}>
              {[...ANSWERS, ...(hasNext ? [{ label: 'Next class' }] : [])].map((x) => <Row key={x.label} style={{ gap: 6 }}><View style={[{ width: 9, height: 9, borderRadius: 5 }, x.dot ? { backgroundColor: t.c[x.dot] } : next]} /><Txt v="caption" c="muted" style={{ fontFamily: FONT.bold }}>{x.label}</Txt></Row>)}
            </Row>
          </View>
          <View style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between', gap: 8 }}>
              <Small>Recent</Small>
              {records.length > SHOWN ? <Press onPress={() => setAll((x) => !x)} label={all ? 'Show fewer' : `Show all ${records.length}`} hitSlop={12}><Txt v="label" c="brandInk" style={{ fontFamily: FONT.displaySemi }}>{all ? 'Show fewer' : `Show all ${records.length}`}</Txt></Press> : null}
            </Row>
            {(all ? records : records.slice(0, SHOWN)).map((r) => {
              const x = answerOf(r.status);
              return (
                <Row key={r.id} style={{ gap: 9, minHeight: 46, paddingLeft: 13, paddingRight: 5, paddingVertical: 4, borderRadius: 16, backgroundColor: t.c.surface2 }}>
                  <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.c[x.dot] }} /><Txt v="label" style={{ flex: 1 }}>{shortDay(r.date)}</Txt>
                  <Txt v="caption" c={x.ink} style={{ fontFamily: FONT.bold }}>{x.label}</Txt>
                  <RoundButton icon="trash-2" size={36} label={`Remove ${shortDay(r.date)}`} onPress={() => setRemoving(r)} />
                </Row>
              );
            })}
          </View>
        </>
      ) : <EmptyState compact pose="calendar" title="No attendance yet" text="Mark a class above" />}
      <ConfirmDelete open={removing} onClose={() => setRemoving(null)} title={removing ? `Remove ${shortDay(removing.date)}?` : ''} text="The class counts as not marked again." confirm="Remove" onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />
    </Card>
  );
}
