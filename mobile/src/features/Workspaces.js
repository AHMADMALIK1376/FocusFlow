// The student's universities or study groups: switch, rename, add. Opened from the home page and the sidebar.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useAction } from '@/lib/data';
import { activeWorkspace, addWorkspace, renameWorkspace, studyLine, switchWorkspace, usePrefs } from '@/lib/prefs';
import { alpha } from '@/theme/colour';
import { FONT, SUBJECT_COLOURS } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from '@/ui/bits';
import Button from '@/ui/Button';
import Clay from '@/ui/Clay';
import { Field } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import { Dialog, Sheet } from '@/ui/Sheet';
import { useToast } from '@/ui/Toast';
import Txt from '@/ui/Txt';

export default function Workspaces({ open, onClose }) {
  const t = useTheme();
  const toast = useToast();
  const { prefs, update } = usePrefs();
  const [show, setShow] = useState(null); // { rename } | 'add'
  const [name, setName] = useState('');
  const close = () => { setShow(null); onClose(); };
  const active = activeWorkspace(prefs);
  const change = useAction(async (fn, said) => { await update(fn); close(); if (said) toast(said); });
  const line = studyLine(prefs.profile);

  return (
    <>
      <Sheet open={open && !show} onClose={close} title="Your workspaces">
        <View style={{ marginHorizontal: -12 }}>
        {prefs.dashboards.map((d, i) => {
          const on = d.id === active.id;
          return (
            <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 16, backgroundColor: on ? t.c.blush : 'transparent' }}>
              <Press label={d.name} selected={on} disabled={change.busy} onPress={() => (on ? close() : change.run(switchWorkspace(d.id)))} style={{ flex: 1, minWidth: 0 }}>
                <Row style={{ gap: 12, minHeight: 56, paddingVertical: 6, paddingLeft: 12 }}>
                  <Clay fill={i ? SUBJECT_COLOURS[i % SUBJECT_COLOURS.length].hex : 'brand'} shadow={null} radius={12} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="card" c={i ? 'logo' : 'onBrand'} style={{ fontSize: 16 }}>{([...d.name.trim()][0] || 'W').toUpperCase()}</Txt>
                  </Clay>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt v="label" style={{ fontSize: 15, fontFamily: FONT.heavy }}>{d.name}</Txt>
                    {on && line ? <Txt v="caption" c="muted" style={{ fontSize: 13, lineHeight: 18 }}>{line}</Txt> : null}
                  </View>
                  {on ? <Icon name="check" size={22} c="brandInk" /> : null}
                </Row>
              </Press>
              <Press label={`Rename ${d.name}`} onPress={() => { setName(d.name); setShow({ rename: d.id }); }} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="pencil" />
              </Press>
            </View>
          );
        })}
        {change.error ? <Txt v="caption" c="focusInk" style={{ padding: 12 }}>{change.error}</Txt> : null}
        <View style={{ height: 1, backgroundColor: alpha(t.c.ink, 0.1), marginVertical: 6, marginHorizontal: 8 }} />
        <Press label="Add workspace" onPress={() => { setName(''); setShow('add'); }}>
          <Row style={{ gap: 12, minHeight: 56, paddingHorizontal: 12 }}>
            <Clay fill={t.c.blush} shadow={null} radius={12} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={22} c="brandInk" /></Clay>
            <Txt v="label" c="brandInk" style={{ fontSize: 15, fontFamily: FONT.heavy }}>Add workspace</Txt>
          </Row>
        </Press>
        </View>
      </Sheet>

      <Dialog open={open && Boolean(show)} onClose={close} title={show === 'add' ? 'Add workspace' : 'Rename workspace'}
        text={show === 'add' ? 'For another university, or a study group.' : undefined}>
        <Field label="Workspace name" value={name} onChangeText={setName} placeholder="Your university" autoFocus maxLength={60} error={change.error} />
        <Row style={{ gap: 12, marginTop: 4 }}>
          <Button kind="neu" style={{ flex: 1 }} onPress={close}>Cancel</Button>
          <Button style={{ flex: 1 }} disabled={!name.trim()} busy={change.busy}
            onPress={() => change.run(show === 'add' ? addWorkspace(name) : renameWorkspace(show.rename, name), show === 'add' ? 'Workspace added' : 'Workspace renamed')}>
            {show === 'add' ? 'Create' : 'Save'}
          </Button>
        </Row>
      </Dialog>
    </>
  );
}
