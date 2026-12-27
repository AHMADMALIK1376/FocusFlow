import React, { useState } from 'react';
import { View } from 'react-native';
import { DAY_PRESETS, DEFAULT_ROUTINE_COLOR, fullDay, orderDays, ROUTINE_COLORS, sameDays, TIME_PRESETS, unusedColor, WEEK, weeksDone } from '@web/features/routine/routinePlan';
import { post, put } from '@/lib/api';
import { refresh, useAction, useNow } from '@/lib/data';
import { coloursOf, routineBody } from '@/lib/routine';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Dot, Row } from '@/ui/bits';
import ColourPick from '@/ui/ColourPick';
import EditWindow, { DayCircles, WindowChips, WindowSwitch } from '@/ui/EditWindow';
import { Field, Label, TimeField } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { Grid2 } from '@/ui/Screen';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const COLOURS = ROUTINE_COLORS.map((c) => ({ name: c.name, hex: c.color }));
const keyOf = (map, test) => Object.keys(map).find((k) => test(map[k])) || null;

// Adds an activity, or edits one (`old`): its name, time, days, and one colour or a colour for each day.
export default function ActivityWindow({ old, day, routines, onDelete, onClose }) {
  const t = useTheme();
  const toast = useToast();
  const now = useNow();
  const [activity, setActivity] = useState(old?.activity || '');
  const [time, setTime] = useState(old?.time || '');
  const [days, setDays] = useState(() => (old ? orderDays(old.repeatOn) : [day]));
  const [colours, setColours] = useState(() => (old ? coloursOf(old) : { [day]: unusedColor(routines) }));
  const [perDay, setPerDay] = useState(() => new Set(Object.values(colours)).size > 1);
  const [picked, setPicked] = useState(null);
  const first = colours[days[0]] || Object.values(colours)[0] || DEFAULT_ROUTINE_COLOR;
  const colourDay = days.includes(picked) ? picked : days[0];
  const shown = perDay ? colours[colourDay] || first : first;
  const paint = (list, hex) => setColours((c) => ({ ...c, ...Object.fromEntries(list.map((d) => [d, hex])) }));
  // A new day starts in the colour that is showing.
  const changeDays = (next) => { paint(next.filter((d) => !days.includes(d)), shown); setDays(orderDays(next)); };
  const save = useAction(async () => {
    if (!activity.trim()) throw new Error('Give the activity a name');
    if (!time) throw new Error('Pick a time');
    if (!days.length) throw new Error('Pick at least one day');
    const body = routineBody({ activity, time, days, colours });
    if (old) await put(`/routines/${old.id}`, body); else await post('/routines', body);
    onClose();
    refresh();
    toast(old ? 'Activity saved' : 'Activity added');
  });
  const what = <Field grow icon="pencil" label="What" placeholder="e.g. Morning gym" value={activity} onChangeText={setActivity} maxLength={60} />;
  const at = <TimeField label="At" value={time} onChange={setTime} />;
  return (
    <EditWindow onClose={onClose} tone={old ? 'info' : 'coral'} over={old ? 'Edit activity' : 'New activity'} title={old ? `Edit "${old.activity}"` : 'Add an activity'} icon={old ? 'pencil' : 'plus'}
      sub={old ? 'Changes apply to every week it repeats.' : 'It repeats every week on the days you pick.'} save={save} saveLabel={old ? 'Save changes' : 'Add to routine'} onDelete={onDelete} deleteLabel="Delete activity">
      {what}
      {old ? (
        <Grid2>
          {at}
          <View>
            <Label>Kept up</Label>
            <Row style={{ gap: 6, minHeight: 44, paddingHorizontal: 11, borderRadius: 16, backgroundColor: t.c.surface2 }}><Icon name="flame" size={16} c="successInk" /><Txt v="caption" style={{ flex: 1, fontFamily: FONT.bold }}>{`Done ${weeksDone(old.completedDays, now)} of the last 8 weeks`}</Txt></Row>
          </View>
        </Grid2>
      ) : <View style={{ gap: 7 }}>{at}<WindowChips value={keyOf(TIME_PRESETS, (x) => x === time)} options={Object.keys(TIME_PRESETS)} onChange={(k) => setTime(TIME_PRESETS[k])} /></View>}
      <View>
        <Label right={days.length ? `${days.length} day${days.length === 1 ? '' : 's'}` : null}>Repeats on</Label>
        <DayCircles all={WEEK} days={days} nameOf={fullDay} onToggle={(d) => changeDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} />
        {old ? null : <View style={{ marginTop: 7 }}><WindowChips value={keyOf(DAY_PRESETS, (x) => sameDays(days, x))} options={Object.keys(DAY_PRESETS)} onChange={(k) => changeDays(DAY_PRESETS[k])} /></View>}
      </View>
      <ColourPick value={shown} options={COLOURS} onChange={(hex) => paint(perDay ? [colourDay] : days, hex)}>
        {old ? (
          <View style={{ gap: 7, marginBottom: 7 }}>
            <WindowSwitch label="Colours" value={perDay} options={[{ value: false, label: 'One colour' }, { value: true, label: 'A colour per day' }]} onChange={(on) => { setPerDay(on); if (!on) paint(days, first); }} />
            {perDay ? (
              <Row style={{ flexWrap: 'wrap', gap: 5 }}>
                {days.map((d) => (
                  <Press key={d} onPress={() => setPicked(d)} label={`Colour for ${fullDay(d)}`} selected={d === colourDay} hitSlop={3}>
                    <Row style={{ gap: 5, minHeight: 30, paddingHorizontal: 8, borderRadius: 99, backgroundColor: t.c.surface2, borderWidth: 2, borderColor: d === colourDay ? t.c.ring : 'transparent' }}><Dot color={colours[d] || first} size={9} /><Txt v="caption" style={{ fontFamily: FONT.bold }}>{d}</Txt></Row>
                  </Press>
                ))}
              </Row>
            ) : null}
          </View>
        ) : null}
      </ColourPick>
    </EditWindow>
  );
}
