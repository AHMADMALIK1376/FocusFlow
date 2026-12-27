import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { classesToRecover, neighbourDay } from '@web/features/attendance/skylineRules';
import { beadKind, beadsFor, subjectBeads } from '@web/features/attendance/skylineYear';
import { nearDay } from '@/lib/dates';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Card, Lines, Row } from '@/ui/bits';
import Button, { RoundButton } from '@/ui/Button';
import Folder, { FTxt } from '@/ui/Folder';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';

const NOW = { Present: ['Attended', 'check', 'successInk'], Late: ['Attended (late)', 'clock', 'successInk'], Absent: ['Missed', 'x', 'focusInk'], Excused: ['Excused', 'minus', 'mutedInk'], Cancelled: ['Not held', 'minus', 'mutedInk'] };
const longDay = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// The day of the tower that was tapped (the busiest one until then). keys: the class days, to step through.
export function SelectedDay({ day, isBusiest, year, keys, onPick }) {
  const t = useTheme();
  const step = (dir, icon, label) => { const key = day && neighbourDay(keys, day.key, dir); return <RoundButton icon={icon} label={label} disabled={!key} onPress={() => onPick(key)} />; };
  return (
    <Folder tone="info" icon="calendar-days" label="Selected day">
      {day ? (
        <View accessibilityLiveRegion="polite">
          <FTxt v="mid" style={{ fontSize: 19, lineHeight: 24 }}>{longDay(day.date)}</FTxt>
          <FTxt style={{ fontFamily: FONT.bold }}>{`${day.sub}${isBusiest ? ` · the busiest day of ${year}` : ''}`}</FTxt>
          {(day.papers || []).map((p, i) => <Row key={i} style={{ gap: 8, marginTop: 8 }}><Icon name="file-text" size={15} c={t.folder.info.ink} /><FTxt style={{ flex: 1, fontFamily: FONT.bold }}>{p}</FTxt></Row>)}
          <View style={{ marginTop: 6 }}>
            <Lines>
              {day.classes.map((c, i) => {
                const [text, icon, ink] = NOW[c.status] || [String(c.status || 'Unknown'), 'minus', 'mutedInk'];
                return (
                  <Row key={i} style={{ gap: 10, paddingVertical: 8 }}>
                    <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: t.scheme === 'dark' ? t.c.surface : alpha(t.c.ink, 0.07) }}><Icon name={icon} size={16} c={ink} /></View>
                    <View style={{ flex: 1, minWidth: 0 }}><FTxt v="mid" style={{ fontSize: 15, lineHeight: 19 }}>{c.name || c.code || 'Class'}</FTxt><FTxt>{text}</FTxt></View>
                  </Row>
                );
              })}
            </Lines>
          </View>
        </View>
      ) : <FTxt>{`No classes marked in ${year} yet. Mark a class on its subject page and the day shows up here.`}</FTxt>}
      <Row style={{ gap: 8, marginTop: 8 }}>
        {step(-1, 'chevron-left', 'Class day before')}
        {step(1, 'chevron-right', 'Class day after')}
        <FTxt style={{ flex: 1, textAlign: 'right' }}>Tap any tower to look at its day</FTxt>
      </Row>
    </Folder>
  );
}

const SHOWN = 3;
export function NeedsAttention({ subjects, limit }) {
  const t = useTheme();
  const low = subjects.filter((s) => s.isAtRisk);
  if (!low.length) return <Folder tone="sage" icon="shield-check" label="Needs attention"><FTxt v="mid">{`Every subject is at ${limit}% or more.`}</FTxt><FTxt>Nothing to catch up on right now.</FTxt></Folder>;
  return (
    <Folder tone="coral" icon="triangle-alert" label="Needs attention" style={{ gap: 11 }}>
      {low.slice(0, SHOWN).map((s) => {
        const n = classesToRecover(s, limit);
        return (
          <Press key={s.id} onPress={() => router.push(`/attendance/${s.id}`)} label={`${s.name}, ${s.percentage} percent. See classes`} scale={0.985}>
            <Row style={{ gap: 10, alignItems: 'flex-start' }}>
              <View style={{ paddingTop: 2 }}><Icon name="triangle-alert" size={17} c={t.folder.coral.accent} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <FTxt v="mid" style={{ fontSize: 15.5, lineHeight: 20 }}>{s.name}</FTxt>
                <FTxt>{`${s.percentage}% now, below the ${limit}% you need.${n ? ` Attend the next ${n} in a row to get back to ${limit}%.` : ''}`}</FTxt>
              </View>
            </Row>
          </Press>
        );
      })}
      {low.length > SHOWN ? <FTxt style={{ fontFamily: FONT.bold }}>{`${low.length - SHOWN} more below ${limit}%, see By subject.`}</FTxt> : null}
    </Folder>
  );
}

// One class as a small bead: attended, late, missed, or not counted.
function Bead({ kind, color, size = 13 }) {
  const t = useTheme();
  const full = kind === 'attended' || kind === 'late';
  return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: full ? color : 'transparent', borderWidth: kind === 'attended' ? 0 : 2, borderStyle: full ? 'solid' : kind === 'missed' ? 'dashed' : 'dotted', borderColor: kind === 'late' ? t.c.warn : kind === 'missed' ? t.c.focusInk : t.c.muted }} />;
}
const LEGEND = [['attended', 'attended'], ['late', 'late'], ['missed', 'missed'], ['excused', 'excused or not held']];
const MAX_BEADS = 40;
const pctInk = (s) => (s.percentage == null ? 'muted' : s.isAtRisk ? 'focusInk' : s.percentage >= 90 ? 'successInk' : 'ink');

function SubjectRow({ s, beads, year, open, onPress, now }) {
  const t = useTheme();
  const attended = (s.present || 0) + (s.late || 0);
  const missed = beads.filter((b) => beadKind(b.status) === 'missed').reverse();
  return (
    <View>
      <Press onPress={onPress} label={`${s.name}, ${s.percentage == null ? 'no classes yet' : `${s.percentage} percent, ${attended} attended, ${s.absent || 0} missed`}`} aria-expanded={open} scale={0.985}>
        <Row style={{ gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 4 }}>
          <Txt v="label" style={{ flex: 1, minWidth: 0, fontFamily: FONT.display, fontSize: 15 }}>{s.name}</Txt>
          {s.percentage == null ? <Txt v="caption" c="muted">No classes yet</Txt> : <Txt v="stat" c={pctInk(s)} style={{ fontSize: 23, lineHeight: 28 }}>{`${s.percentage}%`}</Txt>}
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={16} c="muted" />
        </Row>
      </Press>
      {open ? (
        <View style={{ gap: 9, paddingHorizontal: 4, paddingBottom: 12 }}>
          {beads.length ? <Row style={{ flexWrap: 'wrap', gap: 5 }}>{beads.slice(-MAX_BEADS).map((b, i) => <Bead key={i} kind={beadKind(b.status)} color={s.color || t.c.brand} />)}</Row> : <Txt v="caption" c="muted">{`No classes marked in ${year}`}</Txt>}
          <Txt v="caption" c="muted">{[`${attended} attended`, `${s.absent || 0} missed`, s.classesTotal ? `${s.classesLeft} of ${s.classesTotal} classes left` : ''].filter(Boolean).join(' · ')}</Txt>
          {missed.length ? (
            <View style={{ gap: 6 }}>
              <Txt v="micro" c="muted" style={{ fontFamily: FONT.display, textTransform: 'uppercase' }}>Missed on</Txt>
              <Row style={{ flexWrap: 'wrap', gap: 6 }}>{missed.map((b, i) => <View key={i} style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 99, backgroundColor: alpha(t.c.focus, 0.12) }}><Txt v="micro" c="focusInk" style={{ fontFamily: FONT.bold }}>{nearDay(b.date, now)}</Txt></View>)}</Row>
            </View>
          ) : s.percentage != null ? <Txt v="caption" c="successInk" style={{ fontFamily: FONT.bold }}>No classes missed.</Txt> : null}
          <Button kind="quiet" size="sm" icon="list-checks" onPress={() => router.push(`/attendance/${s.id}`)}>See and mark classes</Button>
        </View>
      ) : null}
    </View>
  );
}

export function BySubject({ overview, byDate, year, now }) {
  const t = useTheme();
  const [open, setOpen] = useState(null);
  const beads = subjectBeads(byDate, year);
  const list = [...overview.subjects].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', gap: 10 }}>
        <Txt v="card" accessibilityRole="header">By subject</Txt>
        <Txt v="bodySm" c="muted">Overall <Txt v="bodySm" style={{ fontFamily: FONT.bold }}>{overview.overallPercentage == null ? 'none yet' : `${overview.overallPercentage}%`}</Txt></Txt>
      </Row>
      <Row style={{ flexWrap: 'wrap', columnGap: 12, rowGap: 3, marginTop: 6 }}>{LEGEND.map(([kind, text]) => <Row key={kind} style={{ gap: 5 }}><Bead kind={kind} color={t.c.brand} size={11} /><Txt v="micro" c="muted">{text}</Txt></Row>)}</Row>
      <Txt v="micro" c="muted" style={{ marginTop: 3, marginBottom: 4 }}>Tap a subject for its missed days</Txt>
      <Lines>{list.map((s) => <SubjectRow key={s.id} s={s} year={year} now={now} beads={beadsFor(beads, s)} open={open === s.id} onPress={() => setOpen(open === s.id ? null : s.id)} />)}</Lines>
    </Card>
  );
}
