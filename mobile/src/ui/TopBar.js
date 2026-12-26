// The floating bar at the top of the main screens: the logo opens the sidebar, the student's picture a small menu.
import React, { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Workspaces from '@/features/Workspaces';
import { useAction } from '@/lib/data';
import { openPage } from '@/lib/pages';
import { usePrefs } from '@/lib/prefs';
import { useSession } from '@/lib/session';
import { alpha } from '@/theme/colour';
import { GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Row } from './bits';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Sidebar from './Sidebar';
import { AskSheet } from './Sheet';
import Txt from './Txt';

const HEIGHT = 68;
export const BAR_ROOM = GUTTER + HEIGHT + 20; // how far down a screen with the bar starts

function Popover({ open, onClose, style, children }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.38) }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={[{ position: 'absolute', top: insets.top + GUTTER + HEIGHT + 6, right: GUTTER, backgroundColor: t.c.surface, borderRadius: 24, padding: 10, gap: 2, boxShadow: `0 12px 32px ${alpha(t.c.shade, 0.35)}` }, style]}>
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

export default function TopBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { user } = useSession();
  const { prefs } = usePrefs();
  const [show, setShow] = useState(null); // 'pages' | 'spaces' | 'menu' | 'logout'
  const close = () => setShow(null);
  const name = prefs.profile.displayName || user?.fullName;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + GUTTER, left: GUTTER, right: GUTTER, alignItems: 'center' }}>
      <Clay fill="coral" shadow="clayBrand" radius={32} style={{ width: '100%', maxWidth: 640, height: HEIGHT, paddingHorizontal: 13, justifyContent: 'center' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Press onPress={() => setShow('pages')} label="Open menu" style={{ minWidth: 48, minHeight: 48, justifyContent: 'center' }}>
            <Image source={require('../../assets/mark.png')} style={{ width: 46, height: 46 }} accessibilityLabel="FocusFlow" />
          </Press>
          <Press onPress={() => setShow('menu')} label="Account menu" style={{ minHeight: 48, justifyContent: 'center' }}>
            <Row style={{ gap: 7 }}><Avatar name={name} profile={prefs.profile} size={38} /><Icon name="chevron-down" size={16} c="onBrand" /></Row>
          </Press>
        </Row>
      </Clay>

      <Sidebar open={show === 'pages'} onClose={close} onWorkspaces={() => setShow('spaces')} name={name} />
      <Workspaces open={show === 'spaces'} onClose={close} />
      <Popover open={show === 'menu'} onClose={close} style={{ width: 216, padding: 8 }}>
        <Press onPress={() => { close(); openPage(router, '/settings', pathname); }} label="Settings">
          <Row style={{ gap: 12, minHeight: 48, paddingHorizontal: 12 }}><Icon name="settings" /><Txt v="label" style={{ fontSize: 15 }}>Settings</Txt></Row>
        </Press>
        <Press onPress={() => setShow('logout')} label="Log out">
          <Row style={{ gap: 12, minHeight: 48, paddingHorizontal: 12 }}><Icon name="log-out" c="brandInk" /><Txt v="label" c="brandInk" style={{ fontSize: 15 }}>Log out</Txt></Row>
        </Press>
      </Popover>
      <LogOut open={show === 'logout'} onClose={close} />
    </View>
  );
}
