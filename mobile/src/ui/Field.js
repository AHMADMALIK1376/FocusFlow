import React, { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { fmt12 } from '@web/features/schedule/todayClasses';
import { longDate, parseYmd, parseTime, ymd } from '@/lib/dates';
import { ListRow, Row } from './bits';
import Icon from './Icon';
import Press from './Press';
import { Sheet } from './Sheet';
import Txt from './Txt';
import { InWindow } from './windowTones';

// The name above a field. In an edit window it is in small capitals. right: a few words at the other end.
export function Label({ children, right }) {
  const win = React.useContext(InWindow);
  if (!children) return null;
  const text = win ? <Txt v="overline" c="muted" style={{ flexShrink: 1, fontFamily: FONT.display, textTransform: 'uppercase', fontSize: 11, lineHeight: 15 }}>{children}</Txt> : <Txt v="label">{children}</Txt>;
  return <Row style={{ justifyContent: 'space-between', gap: 8, marginBottom: win ? 4 : 8 }}>{text}{right ? <Txt v="caption" c={win?.ink} style={{ fontFamily: FONT.bold }}>{right}</Txt> : null}</Row>;
}
const Under = ({ error, hint }) => (error || hint ? (
  <Txt v="caption" c={error ? 'focusInk' : 'muted'} style={{ marginTop: 6, paddingHorizontal: 4 }} accessibilityLiveRegion={error ? 'polite' : 'none'}>{error || hint}</Txt>
) : null);

const useBox = (focused, error) => {
  const t = useTheme();
  const win = React.useContext(InWindow);
  return {
    minHeight: win ? 44 : 52, borderRadius: win ? 16 : 20, ...(win ? { backgroundColor: t.c.surface2 } : { backgroundColor: t.c.surface, boxShadow: t.shadow.neuInset }),
    borderWidth: 2, borderColor: error ? t.c.focus : focused ? t.c.ring : 'transparent',
  };
};

// `grow`: one line that becomes taller when a long name needs it, so the whole name can be read.
export function Field({ label, hint, error, multiline, grow, secure, icon, right, inputRef, editable = true, style, ...input }) {
  const t = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const box = useBox(focused, error);
  const win = React.useContext(InWindow);
  return (
    <View style={style}>
      <Label>{label}</Label>
      <View style={[box, { flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center' }]}>
        {win && icon ? <View style={{ paddingLeft: 13, paddingTop: multiline ? 11 : 0 }}><Icon name={icon} size={18} c={win.ink} /></View> : null}
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={t.c.muted}
          selectionColor={t.c.ring}
          maxFontSizeMultiplier={1.4}
          editable={editable}
          multiline={multiline || grow}
          submitBehavior={grow ? 'blurAndSubmit' : undefined}
          secureTextEntry={secure && !shown}
          onFocus={() => setFocused(true)}
          {...input}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[
            { flex: 1, minWidth: 0, paddingLeft: win ? (icon ? 9 : 14) : 18, paddingRight: 14, paddingVertical: win ? 8 : 12, color: editable ? t.c.ink : t.c.muted, fontFamily: win ? FONT.displaySemi : FONT.body, fontSize: win ? 15 : 16 },
            multiline && { minHeight: win ? 60 : 96, textAlignVertical: 'top' },
            Platform.OS === 'web' && { outlineStyle: 'none' },
          ]}
        />
        {secure ? (
          <Press onPress={() => setShown((v) => !v)} label={shown ? 'Hide password' : 'Show password'} hitSlop={8} style={{ padding: 14 }}>
            <Icon name={shown ? 'eye-off' : 'eye'} c="muted" />
          </Press>
        ) : right ? <View style={{ paddingRight: 16 }}>{right}</View> : null}
      </View>
      <Under error={error} hint={hint} />
    </View>
  );
}

// A box that looks like a field and opens something when tapped.
function TapBox({ label, text, placeholder, icon = 'chevron-down', lead, onPress, error, hint, style }) {
  const box = useBox(false, error);
  const win = React.useContext(InWindow);
  return (
    <View style={style}>
      <Label>{label}</Label>
      <Press onPress={onPress} label={`${label || ''}, ${text || placeholder || 'not set'}`} scale={0.99}>
        <View style={[box, { flexDirection: 'row', alignItems: 'center', paddingLeft: win ? 13 : 18, paddingRight: win ? 10 : 14, gap: 8 }]}>
          {win && lead ? <Icon name={lead} size={18} c={win.ink} /> : null}
          <Txt c={text ? 'ink' : 'muted'} style={[{ flex: 1 }, win && text && { fontFamily: FONT.displaySemi, fontSize: 15 }]}>{text || placeholder}</Txt>
          <Icon name={icon} size={18} c="muted" />
        </View>
      </Press>
      <Under error={error} hint={hint} />
    </View>
  );
}

// options: [{ value, label }] or plain strings.
export function Select({ label, value, options, onChange, placeholder = 'Choose', icon, ...rest }) {
  const [open, setOpen] = useState(false);
  const list = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }));
  const current = list.find((o) => o.value === value);
  return (
    <>
      <TapBox {...rest} lead={icon} label={label} text={current?.label} placeholder={placeholder} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <View style={{ marginHorizontal: -12 }}>
          {list.map((o) => (
            <ListRow key={String(o.value)} title={o.label} sub={o.sub} onPress={() => { setOpen(false); onChange(o.value); }}
              right={o.value === value ? <Icon name="check" c="brandInk" /> : null} />
          ))}
        </View>
      </Sheet>
    </>
  );
}

const toDate = (mode, value) => {
  if (mode === 'date') return parseYmd(value) || new Date();
  const d = new Date();
  const m = /^(\d{1,2}):(\d{2})/.exec(value || '');
  d.setHours(m ? Number(m[1]) : 9, m ? Number(m[2]) : 0, 0, 0);
  return d;
};
const fromDate = (mode, d) => (mode === 'date' ? ymd(d) : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);

// Dates are 'YYYY-MM-DD' and times 'HH:MM', as the server stores them. Android's own pickers open on tap.
function Picker({ mode, label, value, onChange, clearable, ...rest }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (Platform.OS === 'web') {
    // Only for looking at the app in a browser while building it.
    return <Field {...rest} icon={mode === 'date' ? 'calendar-days' : 'clock'} label={label} defaultValue={mode === 'date' ? value : fmt12(value)} onBlur={(e) => onChange(mode === 'date' ? e.target.value : parseTime(e.target.value))} />;
  }
  return (
    <>
      <TapBox {...rest} label={label} text={value ? (mode === 'date' ? longDate(value) : fmt12(value)) : ''} lead={mode === 'date' ? 'calendar-days' : 'clock'} icon={mode === 'date' ? 'calendar-days' : 'clock'} onPress={() => setOpen(true)} />
      {clearable && value ? (
        <Press onPress={() => onChange('')} label={`Clear ${label}`} hitSlop={8} style={{ alignSelf: 'flex-end', paddingTop: 6, paddingHorizontal: 4 }}>
          <Txt v="caption" c="muted" style={{ textDecorationLine: 'underline' }}>Clear</Txt>
        </Press>
      ) : null}
      {open ? (
        <DateTimePicker mode={mode} value={toDate(mode, value)} is24Hour={false} themeVariant={t.scheme}
          onChange={(e, d) => { setOpen(false); if (e.type === 'set' && d) onChange(fromDate(mode, d)); }} />
      ) : null}
    </>
  );
}
export const DateField = (p) => <Picker mode="date" placeholder="Pick a date" {...p} />;
export const TimeField = (p) => <Picker mode="time" placeholder="Pick a time" {...p} />;
