import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import AttendanceSheet from '@/features/AttendanceSheet';
import { useAll, useNow } from '@/lib/data';
import { addDays, dayName, fullDay, parseYmd, ymd } from '@/lib/dates';
import { attendance, attendanceAdvice, attendanceLevel, STATUS } from '@/lib/study';
import { Badge, Card, Dot, EmptyState, ListRow } from '@/ui/bits';
import Button from '@/ui/Button';
import { DateField } from '@/ui/Field';
import Folder, { FTxt } from '@/ui/Folder';
import Ring from '@/ui/Ring';
import Screen, { BackHeader, Pairs, Section } from '@/ui/Screen';
import { Sheet } from '@/ui/Sheet';
import Tile from '@/ui/Tile';
import Txt from '@/ui/Txt';

const PAGE = 20;
// The latest class day with no answer yet: today or one in the last two weeks, else today.
export function dayToMark(subject, records, now) {
  const days = new Set((subject?.schedule || []).map((x) => x.day));
  const marked = new Set(records.map((r) => r.date));
  for (let i = 0; i < 14; i += 1) { const d = addDays(now, -i); if (days.has(dayName(d)) && !marked.has(ymd(d))) return ymd(d); }
  return ymd(now);
}

export default function SubjectAttendance() {
  const { id, mark } = useLocalSearchParams();
  const now = useNow();
  const d = useAll({ subjects: '/subjects', one: `/subject-attendance/subjects/${id}` });
  const [sheet, setSheet] = useState(null);
  const [picking, setPicking] = useState(null); // the date while choosing which class
  const [shown, setShown] = useState(PAGE);
  const s = d.subjects?.find((x) => x.id === id);
  const records = [...(d.one?.records || [])].sort((x, y) => y.date.localeCompare(x.date));
  const sum = d.one?.summary;
  const a = attendance(sum);
  const level = attendanceLevel(a);
  const pick = () => setPicking(dayToMark(s, records, now));
  const ready = Boolean(s && d.one);
  useEffect(() => { if (mark && ready) { setPicking(ymd(new Date())); router.setParams({ mark: undefined }); } }, [mark, ready]);
  const choose = (date) => {
    const x = parseYmd(date);
    const slot = x && s.schedule?.find((y) => y.day === dayName(x));
    setPicking(null);
    setSheet({ subjectId: id, name: s.name, date, room: slot?.room, status: records.find((r) => r.date === date)?.status });
  };
  return (
    <>
      <Screen logo tab="progress" data={d} head={<BackHeader title={s?.name || 'Attendance'} dot={s ? <Dot color={s.color} size={12} /> : null} />}
        dock={s ? <Button icon="check" onPress={pick}>Mark a class</Button> : null}>
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 4 }}>
          <Ring size={160} stroke={12} value={a.pct || 0} label={a.pct == null ? 'Nothing marked yet' : `${a.pct} percent attendance`}><Txt v="hero" style={{ fontSize: 34, lineHeight: 42 }} maxFontSizeMultiplier={1.1}>{a.pct == null ? '--' : `${a.pct}%`}</Txt></Ring>
          <Badge tone={level.tone} icon={level.icon} style={{ alignSelf: 'center' }}>{level.label}</Badge>
          <Txt center style={{ paddingHorizontal: 12 }}>{attendanceAdvice(sum)}</Txt>
        </View>
        <Pairs>
          <Folder tone="sage" icon="circle-check" label="Attended"><FTxt v="big">{String(sum?.present || 0)}</FTxt><FTxt>classes</FTxt></Folder>
          <Tile icon="clock" value={String(sum?.late || 0)} label="Late" />
          <Tile icon="circle-x" value={String(sum?.absent || 0)} label="Missed" />
          <Folder icon="shield-check" label="Excused"><FTxt v="big">{String(sum?.excused || 0)}</FTxt><FTxt>classes</FTxt></Folder>
        </Pairs>
        <Section title="Classes">
          <Card pad={4}>
            {records.length ? records.slice(0, shown).map((r) => {
              const st = STATUS[r.status] || STATUS.Present;
              return <ListRow key={r.id} title={fullDay(r.date)} label={`${fullDay(r.date)}, ${st.label}. Change`} right={<Badge tone={st.tone} icon={st.icon}>{st.label}</Badge>} onPress={() => choose(r.date)} />;
            }) : <EmptyState compact pose="calendar" title="Nothing marked yet" text="Mark a class to start" />}
          </Card>
        </Section>
        {records.length > shown ? <Button kind="neu" size="md" onPress={() => setShown((n) => n + PAGE)}>Show older classes</Button> : null}
      </Screen>
      <Sheet open={picking} onClose={() => setPicking(null)} title="Which class?">
        <View style={{ gap: 16 }}>
          <DateField label="Date" value={picking || ''} onChange={setPicking} />
          <Button onPress={() => choose(picking)} disabled={!picking || picking > ymd(now)}>Next</Button>
          {picking > ymd(now) ? <Txt v="bodySm" c="muted">This day has not come yet.</Txt> : null}
        </View>
      </Sheet>
      <AttendanceSheet target={sheet} onClose={() => setSheet(null)} />
    </>
  );
}
