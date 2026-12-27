import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import Button from './Button';
import Txt from './Txt';

export const Scrim = ({ onPress }) => {
  const t = useTheme();
  return <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.38) }]} onPress={onPress} accessibilityLabel="Close" />;
};

// A sheet from the bottom of the screen. Android's back button and a tap outside both close it.
export function Sheet({ open, onClose, title, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={Boolean(open)} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Scrim onPress={onClose} />
        <View accessibilityViewIsModal style={{ maxHeight: '88%', backgroundColor: t.c.surface, borderTopLeftRadius: 36, borderTopRightRadius: 36, boxShadow: t.shadow.glass }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingBottom: 24 + insets.bottom }}>
            <View style={{ alignSelf: 'center', width: 48, height: 6, borderRadius: 9, backgroundColor: alpha(t.c.ink, 0.15), marginBottom: 16 }} />
            {title ? <Txt v="section" accessibilityRole="header" style={{ marginBottom: 16 }}>{title}</Txt> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// A small window in the middle, for questions that need an answer.
export function Dialog({ open, onClose, title, text, children }) {
  const t = useTheme();
  return (
    <Modal visible={Boolean(open)} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
        <Scrim onPress={onClose} />
        <View accessibilityViewIsModal style={{ backgroundColor: t.c.surface, borderRadius: 28, boxShadow: t.shadow.glass, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 20, gap: 12 }}>
          <Txt v="section" accessibilityRole="header" style={{ fontSize: 22 }}>{title}</Txt>
          {text ? <Txt>{text}</Txt> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function ConfirmDelete({ open, onClose, title, text, onConfirm, busy, error, confirm = 'Delete', keep = 'Keep' }) {
  return (
    <Dialog open={open} onClose={onClose} title={title} text={text}>
      {error ? <Txt v="bodySm" c="focusInk">{error}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <Button kind="ghost" size="md" style={{ flex: 1 }} onPress={onClose} disabled={busy}>{keep}</Button>
        <Button kind="danger" size="md" style={{ flex: 1 }} onPress={onConfirm} busy={busy}>{confirm}</Button>
      </View>
    </Dialog>
  );
}

// "Log out?", "End this session?", "Leave without saving?": the safe answer is the big one.
export function AskSheet({ open, onClose, title, text, stay, leave, onLeave, busy, error }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ gap: 16 }}>
        <Txt>{text}</Txt>
        {error ? <Txt v="bodySm" c="focusInk">{error}</Txt> : null}
        <View style={{ gap: 12 }}>
          <Button onPress={onClose} disabled={busy}>{stay}</Button>
          <Button kind="neu" onPress={onLeave} busy={busy}>{leave}</Button>
        </View>
      </View>
    </Sheet>
  );
}
