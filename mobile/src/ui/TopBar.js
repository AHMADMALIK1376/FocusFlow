// The bar at the top of the main screens: the logo (opens the sidebar) and the workspace on the left, the student's picture on the right.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAction } from '@/lib/data';
import { activeWorkspace, addWorkspace, renameWorkspace, studyLine, switchWorkspace, usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { alpha } from '@/theme/colour';
import { SUBJECT_COLOURS } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Logo, Row } from './bits';
import Button from './Button';
import Clay from './Clay';
import { Field } from './Field';
import Icon from './Icon';
import Press from './Press';
import Sidebar from './Sidebar';
import { AskSheet, Dialog } from './Sheet';
import { useToast } from './Toast';
import Txt from './Txt';

function Popover({ open, onClose, style, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.38) }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[{ position: 'absolute', top: insets.top + 74, right: 16, backgroundColor: t.c.surface, borderRadius: 24, padding: 10, gap: 2, boxShadow: `0 12px 32px ${alpha(t.c.shade, 0.35)}` }, style]}>
        {children}
      </View>
    </Modal>
  );
}

export function LogOut({ open, onClose }) {
  const { signOut } = useSession();
  const { run, busy, error } = useAction(signOut);
  return (
    <AskSheet open={open} onClose={onClose} title="Log out?" text="Your data stays safe in your account." stay="Stay logged in" leave="Log out" onLeave={run} busy={busy} error={error} />
  );
}

// menu: the picture opens Settings and Log out (Today). plain: no picture (inside Settings).
export default function TopBar({ menu, plain }) {
  const t = useTheme();
  const toast = useToast();
  const { user } = useSession();
  const { prefs, update } = usePrefs();
  const [show, setShow] = useState(null); // 'pages' | 'spaces' | 'menu' | 'logout' | { rename } | 'add'
  const [name, setName] = useState('');
  const close = () => setShow(null);
  const active = activeWorkspace(prefs);
  const change = useAction(async (fn, said) => { await update(fn); close(); if (said) toast(said); });
  const line = studyLine(prefs.profile);

  return (
    <>
      <Row style={{ justifyContent: 'space-between', gap: 12 }}>
        <Row style={{ flexShrink: 1, minWidth: 0 }}>
          <Press onPress={() => setShow('pages')} label="Open menu"><Logo /></Press>
          <Press onPress={() => setShow('spaces')} label={`Workspace: ${active.name}. Switch workspace`} style={{ flexShrink: 1, minWidth: 0, minHeight: 48, paddingLeft: 12, justifyContent: 'center' }}>
            <Row style={{ gap: 6 }}>
              <Txt v="card" numberOfLines={1} style={{ flexShrink: 1 }}>{active.name}</Txt>
              <Icon name="chevron-down" size={18} c="muted" />
            </Row>
          </Press>
        </Row>
        {plain ? null : <Press onPress={() => (menu ? setShow('menu') : router.push('/settings'))} label={menu ? 'Account menu' : 'Settings'} style={{ padding: 2 }}>
          <Avatar name={prefs.profile.displayName || user?.fullName} profile={prefs.profile} />
        </Press>}
      </Row>

      <Sidebar open={show === 'pages'} onClose={close} name={prefs.profile.displayName || user?.fullName} profile={prefs.profile} />

      <Popover open={show === 'menu'} onClose={close} style={{ width: 216, padding: 8 }}>
        <Press onPress={() => { close(); router.push('/settings'); }} label="Settings">
          <Row style={{ gap: 12, minHeight: 48, paddingHorizontal: 12 }}><Icon name="settings" /><Txt v="label" style={{ fontSize: 15 }}>Settings</Txt></Row>
        </Press>
        <Press onPress={() => setShow('logout')} label="Log out">
          <Row style={{ gap: 12, minHeight: 48, paddingHorizontal: 12 }}><Icon name="log-out" c="brandInk" /><Txt v="label" c="brandInk" style={{ fontSize: 15 }}>Log out</Txt></Row>
        </Press>
      </Popover>

      <Popover open={show === 'spaces'} onClose={close} style={{ left: 16 }}>
        <Txt v="overline" c="muted" style={{ textTransform: 'uppercase', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4 }}>Your workspaces</Txt>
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
                    <Txt v="label" numberOfLines={1} style={{ fontSize: 15, fontFamily: 'Nunito_800ExtraBold' }}>{d.name}</Txt>
                    {on && line ? <Txt v="caption" c="muted" numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>{line}</Txt> : null}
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
            <Txt v="label" c="brandInk" style={{ fontSize: 15, fontFamily: 'Nunito_800ExtraBold' }}>Add workspace</Txt>
          </Row>
        </Press>
      </Popover>

      <Dialog open={show === 'add' || Boolean(show?.rename)} onClose={close} title={show === 'add' ? 'Add workspace' : 'Rename workspace'}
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

      <LogOut open={show === 'logout'} onClose={close} />
    </>
  );
}
