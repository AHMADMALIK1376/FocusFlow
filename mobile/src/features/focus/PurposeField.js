import React, { useRef, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { addPurpose, purposeRows, removePurpose, savedPurposes } from '@/lib/focusPage';
import { useAction } from '@/lib/data';
import { colourOf } from '@/lib/study';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Dot, Row } from '@/ui/bits';
import { Field } from '@/ui/Field';
import Icon from '@/ui/Icon';
import Press from '@/ui/Press';
import Txt from '@/ui/Txt';
import { InWindow, windowTone } from '@/ui/windowTones';

// "What are you focusing on?": type anything, or pick a subject or a saved purpose from the list that opens under it.
export default function PurposeField({ value, onChange, subjects, prefs, update, disabled, error }) {
  const t = useTheme();
  const box = useRef(null);
  const [open, setOpen] = useState(false);
  const names = [...new Set(subjects.map((s) => s.name).filter(Boolean))];
  const { rows, canSave } = purposeRows(names, savedPurposes(prefs), value);
  const change = useAction((fn) => update(fn));
  const close = () => { setOpen(false); Keyboard.dismiss(); };
  const pick = (name) => { onChange(name); close(); };
  const toggle = () => { if (open) close(); else setOpen(true); };
  const line = { minHeight: 44, paddingVertical: 8, paddingHorizontal: 12, gap: 10 };
  return (
    <InWindow.Provider value={windowTone(t, 'coral')}>
      <Field inputRef={box} value={value} onChangeText={(v) => { onChange(v); setOpen(true); }} onFocus={() => setOpen(true)} onSubmitEditing={close} editable={!disabled} grow maxLength={80}
        placeholder="What are you focusing on?" accessibilityLabel="What are you focusing on?" returnKeyType="done" error={error}
        right={disabled ? null : (
          <Row style={{ gap: 10 }}>
            {value ? <Press onPress={() => { onChange(''); setOpen(true); }} label="Clear" hitSlop={10}><Icon name="x" size={17} c="muted" /></Press> : null}
            <Press onPress={toggle} label={open ? 'Close the list' : 'Open the list'} hitSlop={12}><View style={open && { transform: [{ rotate: '180deg' }] }}><Icon name="chevron-down" size={19} c="muted" /></View></Press>
          </Row>
        )} />
      {open && !disabled ? (
        <View style={{ marginTop: 6, borderRadius: 18, backgroundColor: t.c.surface, borderWidth: 1, borderColor: alpha(t.c.ink, 0.08), boxShadow: t.shadow.glass, overflow: 'hidden' }}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 264 }}>
            {canSave ? (
              <Press onPress={() => change.run(addPurpose(value)).then((done) => done && close())} disabled={change.busy} label={`Save ${value.trim()}`}>
                <Row style={line}><Icon name="plus" size={17} c="brandInk" /><Txt v="label" c="brandInk" style={{ flex: 1, fontFamily: FONT.display }}>{change.busy ? 'Saving' : `Save “${value.trim()}”`}</Txt></Row>
              </Press>
            ) : null}
            {rows.map((r) => (
              <Row key={r.name}>
                <Press onPress={() => pick(r.name)} label={r.name} selected={r.name === value} style={{ flex: 1, minWidth: 0 }}>
                  <Row style={line}>
                    {r.own ? <Icon name="target" size={15} c="muted" /> : <View style={{ width: 15, alignItems: 'center' }}><Dot color={colourOf(r.name, subjects)} /></View>}
                    <Txt v="label" style={{ flex: 1, fontFamily: FONT.displaySemi }}>{r.name}</Txt>
                    {r.name === value ? <Icon name="check" size={17} c="brandInk" /> : null}
                  </Row>
                </Press>
                {r.own ? <Press onPress={() => change.run(removePurpose(r.name))} disabled={change.busy} label={`Remove ${r.name}`} hitSlop={6} style={{ padding: 12 }}><Icon name="trash-2" size={16} c="muted" /></Press> : null}
              </Row>
            ))}
            {rows.length || canSave ? null : <Txt v="bodySm" c="muted" style={{ padding: 12 }}>Type what you are working on, then save it to pick it next time.</Txt>}
          </ScrollView>
          {change.error ? <Txt v="caption" c="focusInk" style={{ paddingHorizontal: 12, paddingBottom: 10 }}>{change.error}</Txt> : null}
        </View>
      ) : null}
    </InWindow.Provider>
  );
}
