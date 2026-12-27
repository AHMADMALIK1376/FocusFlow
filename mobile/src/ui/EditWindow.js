import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Row } from './bits';
import Button from './Button';
import Icon from './Icon';
import Press from './Press';
import { Scrim } from './Sheet';
import Txt from './Txt';
import { InWindow, windowTone } from './windowTones';

const TAB = 'M0 16V12Q0 0 12 0H84Q90 0 93.5 4.5L99 12Q102 16 108 16Z';

// The website's edit window: a folder with a coloured top, small enough to fit a phone's screen. Cancel and Save are
// always in sight; a form that is still longer (or large letters) scrolls between the top and them.
// save: what useAction returned. onDelete: a red Delete at the bottom left. tone or color: see windowTones.
export function WindowBox({ onClose, save, saveLabel = 'Save changes', saveIcon, onDelete, deleteLabel = 'Delete', tone, color, icon = 'pencil', over, title, sub, top, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const k = windowTone(t, tone, color);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'center', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8, paddingHorizontal: 12 }}>
      <Scrim onPress={onClose} />
      <View accessibilityViewIsModal style={{ flexShrink: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Svg width={132} height={16} viewBox="0 0 112 16" preserveAspectRatio="none"><Path d={TAB} fill={k.head} /></Svg>
        <View style={{ flexShrink: 1, marginTop: -1, borderRadius: 26, borderTopLeftRadius: 0, overflow: 'hidden', backgroundColor: t.c.surface }}>
          <Row style={{ gap: 11, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: k.head }}>
            <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: k.fill, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} c={k.on} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              {over ? <Txt v="micro" c="mutedInk" maxFontSizeMultiplier={1.15} style={{ fontFamily: FONT.display, textTransform: 'uppercase', letterSpacing: 0.5 }}>{over}</Txt> : null}
              <Txt v="card" style={{ fontSize: 18, lineHeight: 22 }} accessibilityRole="header">{title}</Txt>
              {sub ? <Txt v="micro" c="mutedInk" maxFontSizeMultiplier={1.15} style={{ fontFamily: FONT.bold }}>{sub}</Txt> : null}
            </View>
            <Press onPress={onClose} label="Close" hitSlop={8}>
              <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.c.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={16} c="muted" /></View>
            </Press>
          </Row>
          <InWindow.Provider value={k}>
            {top ? <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>{top}</View> : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, gap: 12 }}>{children}</ScrollView>
            <View style={{ paddingHorizontal: 14, paddingTop: 4, paddingBottom: 12, gap: 6 }}>
              {save.error ? <Txt v="caption" c="focusInk" accessibilityLiveRegion="polite" style={{ fontFamily: FONT.bold }}>{save.error}</Txt> : null}
              <Row style={{ gap: 8 }}>
                <View style={{ flex: 1, alignItems: 'flex-start' }}>
                  {onDelete ? (
                    <Press onPress={onDelete} label={deleteLabel} hitSlop={8}>
                      <Row style={{ gap: 5, minHeight: 40 }}><Icon name="trash-2" size={18} c="focusInk" />{width < 345 ? null : <Txt v="label" c="focusInk" maxFontSizeMultiplier={1.15} style={{ fontFamily: FONT.display }}>Delete</Txt>}</Row>
                    </Press>
                  ) : null}
                </View>
                <Button kind="quiet" size="win" onPress={onClose} disabled={save.busy}>Cancel</Button>
                <Button size="win" style={{ flexShrink: 1 }} icon={saveIcon} fill={k.fill} ink={k.on} onPress={() => save.run()} busy={save.busy}>{saveLabel}</Button>
              </Row>
            </View>
          </InWindow.Provider>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export default function EditWindow({ open = true, ...rest }) {
  return (
    <Modal visible={Boolean(open)} transparent animationType="fade" onRequestClose={rest.onClose} statusBarTranslucent navigationBarTranslucent>
      <WindowBox {...rest} />
    </Modal>
  );
}

// Two choices inside a window: the chosen one is a white pill. options: [{ value, label }]
export function WindowSwitch({ value, options, onChange, label }) {
  const t = useTheme();
  const k = React.useContext(InWindow);
  return (
    <Row accessibilityLabel={label} style={{ padding: 3, borderRadius: 99, backgroundColor: t.c.surface2 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press key={String(o.value)} onPress={() => onChange(o.value)} label={o.label} selected={on} role="tab" style={{ flex: 1 }}>
            <View style={{ minHeight: 34, paddingHorizontal: 4, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.c.surface : 'transparent', boxShadow: on ? '0 2px 6px rgba(0, 0, 0, 0.1)' : undefined }}>
              <Txt v="label" center c={on ? k.ink : 'muted'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.displaySemi, fontSize: 13 }}>{o.label}</Txt>
            </View>
          </Press>
        );
      })}
    </Row>
  );
}

// Small round-ended choices, several in a row.
export function WindowChips({ value, options, onChange }) {
  const t = useTheme();
  const k = React.useContext(InWindow);
  return (
    <Row style={{ flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Press key={o} onPress={() => onChange(o)} label={o} selected={on} hitSlop={3}>
            <View style={{ minHeight: 34, paddingHorizontal: 13, borderRadius: 99, justifyContent: 'center', backgroundColor: on ? k.fill : t.c.surface2 }}><Txt v="label" c={on ? k.on : 'mutedInk'} maxFontSizeMultiplier={1.15} style={{ fontFamily: FONT.displaySemi, fontSize: 13 }}>{o}</Txt></View>
          </Press>
        );
      })}
    </Row>
  );
}

// The seven round day buttons.
export function DayCircles({ days, all, onToggle, nameOf }) {
  const t = useTheme();
  const k = React.useContext(InWindow);
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      {all.map((d) => {
        const on = days.includes(d);
        return (
          <Press key={d} onPress={() => onToggle(d)} label={nameOf(d)} role="checkbox" checked={on} hitSlop={4} scale={0.92}>
            <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? k.fill : t.c.surface2 }}><Txt v="label" c={on ? k.on : 'mutedInk'} maxFontSizeMultiplier={1.1} style={{ fontFamily: FONT.display }}>{d[0]}</Txt></View>
          </Press>
        );
      })}
    </Row>
  );
}
