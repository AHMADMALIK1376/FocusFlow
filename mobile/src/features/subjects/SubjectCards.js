import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { subjectGrade } from '@web/features/grades/gpa';
import { fmt12, fmtRange } from '@web/features/schedule/todayClasses';
import { assignmentStats, durationLabel, weekSlots } from '@web/features/subjects/subjectHub';
import MarksWindow from '@/features/MarksWindow';
import { del, post } from '@/lib/api';
import { refresh, useAction } from '@/lib/data';
import { countdownShort, daysUntil, ymd } from '@/lib/dates';
import { afterChange } from '@/lib/save';
import { columnOf, isDone, roomText } from '@/lib/study';
import { useTickAssignment, useTickExam } from '@/lib/tick';
import { alpha, mix } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge, Card, CheckDot, EmptyState, Lines, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import { Field } from '@/ui/Field';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Ring from '@/ui/Ring';
import { ConfirmDelete } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';
import { shortDay } from './AttendanceCard';

// A line to type a name in, with an Add button beside it.
function QuickAdd({ placeholder, onAdd }) {
  const [text, setText] = useState('');
  const add = useAction(async () => { if (text.trim()) { await onAdd(text.trim()); setText(''); } });
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ gap: 8, alignItems: 'center' }}>
        <Field style={{ flex: 1, minWidth: 0 }} accessibilityLabel={placeholder} placeholder={placeholder} value={text} onChangeText={setText} maxLength={120} onSubmitEditing={() => add.run()} returnKeyType="done" />
        <Button size="win" icon="plus" disabled={!text.trim()} busy={add.busy} onPress={() => add.run()}>ADD</Button>
      </Row>
      {add.error ? <Txt v="caption" c="focusInk">{add.error}</Txt> : null}
    </View>
  );
}

// A question before something is deleted. what: { title, text, path } or null.
function useRemove() {
  const toast = useToast();
  const [what, setWhat] = useState(null);
  const remove = useAction(async () => { await del(what.path); setWhat(null); afterChange(); toast('Deleted'); });
  return [setWhat, <ConfirmDelete key="ask" open={what} onClose={() => setWhat(null)} title={what?.title} text={what?.text || 'This cannot be undone.'} onConfirm={() => remove.run()} busy={remove.busy} error={remove.error} />];
}

const COLUMN = { 'col-todo': ['To do', 'muted'], 'col-doing': ['In progress', 'info'], 'col-done': ['Done', 'success'] };

export function AssignmentsCard({ subjectId, list, now }) {
  const t = useTheme();
  const tick = useTickAssignment();
  const [ask, question] = useRemove();
  const s = assignmentStats(list, ymd(now));
  return (
    <Card style={{ gap: 13 }}>
      <Row style={{ justifyContent: 'space-between', gap: 8 }}>
        <Txt v="card" accessibilityRole="header">Assignments</Txt>
        <Press onPress={() => router.dismissTo('/plan?view=assignments')} label="Open the board" hitSlop={12}><Row style={{ gap: 3 }}><Txt v="label" c="brandInk" style={{ fontFamily: FONT.displaySemi }}>Board</Txt><Icon name="chevron-right" size={16} c="brandInk" /></Row></Press>
      </Row>
      {s.total ? (
        <Row style={{ gap: 14 }}>
          <Ring size={66} stroke={7} value={s.pct} label={`${s.pct} percent submitted`}><Txt v="micro" maxFontSizeMultiplier={1} style={{ fontFamily: FONT.display, fontSize: 11.5 }}>{`${s.pct}%`}</Txt></Ring>
          <View style={{ flex: 1, gap: 7 }}>
            <Txt v="label" style={{ fontFamily: FONT.displaySemi, fontSize: 15 }}>{`${s.done} of ${s.total} submitted`}</Txt>
            <Row style={{ height: 10, borderRadius: 9, overflow: 'hidden', backgroundColor: t.c.surface2 }}>{[['done', 'success'], ['doing', 'info'], ['todo', 'warn']].map(([k, c]) => (s[k] ? <View key={k} style={{ flex: s[k], height: 10, backgroundColor: t.c[c] }} /> : null))}</Row>
            <Txt v="caption" c={s.overdue ? 'focusInk' : 'muted'}>{[`${s.todo} to do`, `${s.doing} in progress`, s.overdue ? `${s.overdue} overdue` : ''].filter(Boolean).join(' · ')}</Txt>
          </View>
        </Row>
      ) : null}
      <QuickAdd placeholder="New assignment" onAdd={async (title) => { await post('/assignments', { title, subjectId, columnId: 'col-todo' }); afterChange(); }} />
      {list.length ? list.map((a) => {
        const [name, tone] = COLUMN[columnOf(a)];
        return (
          <Row key={a.id} style={{ gap: 11, paddingLeft: 12, paddingRight: 7, paddingVertical: 9, borderRadius: 18, backgroundColor: t.c.surface2 }}>
            <CheckDot size={26} on={isDone(a)} label={`${a.title}, done`} onPress={() => tick(a)} />
            <Press style={{ flex: 1, minWidth: 0 }} label={`Edit ${a.title}`} onPress={() => router.push(`/assignment?id=${a.id}`)}>
              <Txt v="label" c={isDone(a) ? 'muted' : 'ink'} style={isDone(a) ? { textDecorationLine: 'line-through' } : null}>{a.title}</Txt>
              <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 3 }}><Badge tone={tone}>{name}</Badge>{a.dueDate ? <Txt v="caption" c="muted">{`Due ${shortDay(a.dueDate)}`}</Txt> : null}</Row>
            </Press>
            <RoundButton icon="trash-2" size={36} label={`Delete ${a.title}`} onPress={() => ask({ title: `Delete ${a.title}?`, path: `/assignments/${a.id}` })} />
          </Row>
        );
      }) : <EmptyState compact pose="paper" title="No assignments yet" text="Add one above" />}
      {question}
    </Card>
  );
}

// The week with this subject's classes in it (the day of the next one has a thick edge), then each class in full.
export function ScheduleCard({ subject, times, nextDay }) {
  const t = useTheme();
  const colour = subject.color || t.c.brand;
  return (
    <Card style={{ gap: 13 }}>
      <Txt v="card" accessibilityRole="header">Class schedule</Txt>
      {times.length ? (
        <>
          <Row style={{ gap: 6, alignItems: 'stretch' }}>
            {weekSlots(subject.schedule).map(({ day, slots }) => (
              <View key={day} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 6 }}>
                <Txt v="caption" c={slots.length ? 'ink' : 'muted'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.displaySemi }}>{day.slice(0, 3)}</Txt>
                <View style={{ alignSelf: 'stretch', flexGrow: 1, minHeight: 58, borderRadius: 14, paddingVertical: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: slots.length ? mix(colour, t.c.surface, 0.14) : t.c.surface2, borderWidth: slots.length ? (day === nextDay ? 2 : 1.5) : 0, borderColor: day === nextDay ? colour : mix(colour, t.c.surface, 0.35) }}>
                  {slots.length ? <><Txt v="micro" center maxFontSizeMultiplier={1.05} style={{ fontFamily: FONT.display }}>{fmt12(slots[0].start).replace(/ (AM|PM)$/, '')}</Txt>{slots[0].room ? <Txt v="micro" c="mutedInk" center maxFontSizeMultiplier={1.05} style={{ fontSize: 9.5, lineHeight: 12 }}>{slots[0].room}</Txt> : null}{slots.length > 1 ? <Txt v="micro" c="mutedInk" maxFontSizeMultiplier={1.05} style={{ fontSize: 9.5, lineHeight: 12 }}>{`+${slots.length - 1}`}</Txt> : null}</> : null}
                </View>
              </View>
            ))}
          </Row>
          {times.map((x, i) => (
            <Row key={x.id || i} style={{ gap: 11, padding: 10, borderRadius: 18, backgroundColor: t.c.surface2 }}>
              <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.surface }}><Icon name="clock" size={17} c={colour} /></View>
              <View style={{ flex: 1 }}><Txt v="label" style={{ fontFamily: FONT.displaySemi }}>{`${x.day} · ${fmtRange(x.start, x.end)}`}</Txt><Txt v="caption" c="muted" style={{ fontFamily: FONT.bold }}>{[roomText(x.room), durationLabel(x.start, x.end)].filter(Boolean).join(' · ') || 'No room saved'}</Txt></View>
            </Row>
          ))}
        </>
      ) : <EmptyState compact pose="timetable" title="No class times set" text="Add them with the pencil at the top" />}
    </Card>
  );
}

const Line = ({ children }) => <Row style={{ gap: 10, minHeight: 50, paddingVertical: 7 }}>{children}</Row>;
const plain = (n) => String(Math.round(Number(n) * 100) / 100);

export function GradesFolder({ subjectId, list }) {
  const t = useTheme();
  const [sheet, setSheet] = useState(null); // a result to change, or { kind } for a new one
  const g = subjectGrade(list.filter((x) => x.score != null));
  return (
    <Folder tone="sun" icon="award" label="Grades" action={{ icon: 'plus', text: 'Add', label: 'Add marks', onPress: () => setSheet({}) }}>
      {list.length ? (
        <>
          {g ? <Row style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}><Badge tone={g.points >= 3 ? 'success' : g.points >= 2 ? 'info' : 'focus'}>{`${g.percent}% · ${g.letter}`}</Badge><FTxt>{`from ${list.length} score${list.length === 1 ? '' : 's'}`}</FTxt></Row> : null}
          <Lines>
            {list.map((x) => (
              <Line key={x.id}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <FTxt v="mid" style={{ fontSize: 15 }}>{x.title}</FTxt>
                  <FTxt>{[x.category, x.score == null ? 'No marks yet' : `${plain(x.score)}/${plain(x.maxScore)}`, x.score != null && x.maxScore > 0 ? `${Math.round((x.score / x.maxScore) * 100)}%` : '', Number(x.weight) ? `weight ${plain(x.weight)}%` : ''].filter(Boolean).join(' · ')}</FTxt>
                </View>
                <RoundButton icon="pencil" size={36} label={`Edit ${x.title}`} onPress={() => setSheet(x)} />
              </Line>
            ))}
          </Lines>
        </>
      ) : (
        <>
          <FTxt v="mid">No grades yet</FTxt>
          <FTxt>Add a quiz, assignment or exam score to see your grade for this subject.</FTxt>
          <Row style={{ flexWrap: 'wrap', gap: 7, marginTop: 9 }}>
            {['Quiz', 'Assignment', 'Midterm', 'Final'].map((kind) => <Press key={kind} onPress={() => setSheet({ kind })} label={`Add ${kind}`} hitSlop={5}><View style={{ minHeight: 34, paddingHorizontal: 13, borderRadius: 99, justifyContent: 'center', backgroundColor: t.c.surface }}><Txt v="label" c="warnInk" style={{ fontFamily: FONT.displaySemi, fontSize: 13 }}>{kind}</Txt></View></Press>)}
          </Row>
        </>
      )}
      {sheet ? <MarksWindow open item={sheet.id ? sheet : null} kind={sheet.kind} subjectId={subjectId} onClose={() => setSheet(null)} /> : null}
    </Folder>
  );
}

// Still to come first, soonest at the top, then what is late.
export function ExamsFolder({ subjectId, list, now }) {
  const tick = useTickExam();
  const [ask, question] = useRemove();
  const today = ymd(now);
  const open = list.filter((x) => !x.isDone).sort((a, b) => a.date.localeCompare(b.date));
  const items = [...open.filter((x) => x.date >= today), ...open.filter((x) => x.date < today).reverse()].slice(0, 8);
  return (
    <Folder tone="info" icon="calendar-clock" label="Exams & deadlines" action={{ icon: 'plus', text: 'Add', label: 'Add an exam or deadline', onPress: () => router.push(`/deadline?subjectId=${subjectId}`) }}>
      {items.length ? (
        <Lines>
          {items.map((x) => (
            <Line key={x.id}>
              <CheckDot size={24} on={x.isDone} label={`${x.title}, done`} onPress={() => tick(x)} />
              <Press style={{ flex: 1, minWidth: 0 }} label={`Edit ${x.title}`} onPress={() => router.push(`/deadline?id=${x.id}`)}>
                <FTxt v="mid" style={{ fontSize: 15 }}>{x.title}</FTxt>
                <FTxt>{[x.type, shortDay(x.date), fmt12(x.time), x.location].filter(Boolean).join(' · ')}</FTxt>
              </Press>
              <FTxt style={{ maxWidth: 70, textAlign: 'right', fontFamily: FONT.bold }}>{countdownShort(x.date, now)}</FTxt>
              <RoundButton icon="trash-2" size={36} label={`Delete ${x.title}`} onPress={() => ask({ title: `Delete ${x.title}?`, text: 'Its reminders go with it. This cannot be undone.', path: `/exams/${x.id}` })} />
            </Line>
          ))}
        </Lines>
      ) : <><FTxt v="mid">Nothing upcoming</FTxt><FTxt>Add an exam, quiz or deadline and it gets a countdown here and on your dashboard.</FTxt></>}
      {question}
    </Folder>
  );
}

export function FlashcardsFolder({ subjectId, list }) {
  const t = useTheme();
  return (
    <Folder tone="sage" icon="layers" label="Flashcards" action={{ text: 'All decks', onPress: () => router.push('/flashcards') }} style={{ gap: 11 }}>
      {list.length ? (
        <View>
          <Lines>
            {list.map((x) => (
              <Press key={x.id} onPress={() => router.push(`/flashcards/${x.id}`)} label={`${x.name}, ${x.cardCount} cards`}>
                <Line><Icon name="layers" size={18} c={t.folder.sage.accent} /><View style={{ flex: 1 }}><FTxt v="mid" style={{ fontSize: 15 }}>{x.name}</FTxt><FTxt>{`${x.cardCount} card${x.cardCount === 1 ? '' : 's'}`}</FTxt></View>{x.dueCount ? <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, backgroundColor: alpha(t.c.focus, 0.18) }}><FTxt style={{ fontFamily: FONT.bold }}>{`${x.dueCount} due`}</FTxt></View> : null}<Icon name="chevron-right" size={18} c={t.folder.sage.accent} /></Line>
              </Press>
            ))}
          </Lines>
        </View>
      ) : <View><FTxt v="mid">No decks yet</FTxt><FTxt>Make a deck to revise this subject between classes.</FTxt></View>}
      <QuickAdd placeholder="New deck name" onAdd={async (name) => { const { id } = await post('/flashcards/decks', { name, subjectId }); refresh(); router.push(`/flashcards/${id}`); }} />
    </Folder>
  );
}

// "in 3 days" for the small folder of the next exam.
export const daysLeft = (x, now) => { const n = daysUntil(x.date, now); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`; };
