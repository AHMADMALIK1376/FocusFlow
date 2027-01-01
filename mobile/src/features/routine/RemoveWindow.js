import React, { useState } from 'react';
import { View } from 'react-native';
import { fullDay, listDays, orderDays, removalSummary } from '@web/features/routine/routinePlan';
import { del, put } from '@/lib/api';
import { refresh, useAction } from '@/lib/data';
import { colourOn, coloursOf, routineBody } from '@/lib/routine';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Dot, Row } from '@/ui/bits';
import EditWindow, { DayCircles, WindowChips, WindowSwitch } from '@/ui/EditWindow';
import { Label } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

const EVERY = 'Every day it repeats';
const SOME = 'Only some days';

// Removes an activity from all or some of its days, or clears the whole week. The line at the bottom says what will happen.
// list: the activities to pick from. day: the day it was opened from. count: how many the whole week has.
export default function RemoveWindow({ activity, list, day, count, onClose }) {
  const t = useTheme();
  const toast = useToast();
  const startSome = Boolean(day) && activity.repeatOn.includes(day) && activity.repeatOn.length > 1;
  const [whole, setWhole] = useState(false);
  const [id, setId] = useState(activity.id);
  const [some, setSome] = useState(startSome);
  const [days, setDays] = useState(startSome ? [day] : []);
  const current = list.find((r) => r.id === id) || activity;
  const repeat = orderDays(current.repeatOn);
  const removing = some ? days : repeat;
  const all = removing.length === repeat.length;
  const save = useAction(async () => {
    if (whole) await del('/routines');
    else if (!removing.length) throw new Error('Pick at least one day');
    else if (all) await del(`/routines/${current.id}`);
    else await put(`/routines/${current.id}`, routineBody({ activity: current.activity, time: current.time, days: repeat.filter((d) => !removing.includes(d)), colours: coloursOf(current) }));
    onClose();
    refresh();
    toast(whole ? 'Your week is empty now' : `${current.activity} removed`);
  });
  return (
    <EditWindow onClose={onClose} tone="danger" icon="trash-2" over="Remove" title="Remove from your routine" sub="Pick what to remove. Nothing else changes." save={save}
      saveLabel={whole ? 'Clear the week' : all ? 'Remove completely' : `Remove from ${removing.length === 1 ? listDays(removing) : `${removing.length} days`}`}>
      <WindowSwitch label="What to remove" value={whole} options={[{ value: false, label: 'One activity' }, { value: true, label: 'The whole week' }]} onChange={setWhole} />
      {whole ? null : (
        <>
          <View>
            <Label>Which one</Label>
            <Row style={{ flexWrap: 'wrap', gap: 6 }}>
              {list.map((r) => (
                <Press key={r.id} onPress={() => { setId(r.id); setSome(false); setDays([]); }} label={r.activity} selected={r.id === id} hitSlop={3} style={{ maxWidth: '100%' }}>
                  <Row style={{ gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: r.id === id ? alpha(t.c.focus, 0.12) : t.c.surface2, borderWidth: 1.5, borderColor: r.id === id ? alpha(t.c.focus, 0.45) : 'transparent' }}><Dot color={colourOn(r, day || r.repeatOn[0])} /><Txt v="caption" style={{ flexShrink: 1, fontFamily: FONT.bold }}>{r.activity}</Txt></Row>
                </Press>
              ))}
            </Row>
          </View>
          <View style={{ gap: 7 }}>
            <Label>From</Label>
            <WindowChips value={some ? SOME : EVERY} options={repeat.length > 1 ? [EVERY, SOME] : [EVERY]} onChange={(k) => { setSome(k === SOME); setDays([]); }} />
            {some ? <DayCircles all={repeat} days={days} nameOf={fullDay} onToggle={(d) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : orderDays([...x, d])))} /> : null}
          </View>
        </>
      )}
      <Row style={{ gap: 9, alignItems: 'flex-start', padding: 11, borderRadius: 16, backgroundColor: alpha(t.c.focus, 0.1) }} accessibilityLiveRegion="polite">
        <Icon name="info" size={16} c="focusInk" /><Txt v="caption" style={{ flex: 1, fontFamily: FONT.bold }}>{removalSummary({ whole, name: current.activity, repeatOn: repeat, removing, count })}</Txt>
      </Row>
    </EditWindow>
  );
}
