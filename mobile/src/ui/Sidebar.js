// The website's sidebar, sliding in from the left when the logo is tapped. It covers the app until a page is
// picked, or until it is closed: a tap beside it, a swipe to the left, or Android's back button.
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isHere, openPage, PAGES } from '@/lib/pages';
import { activeWorkspace, usePrefs } from '@/lib/prefs';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Row } from './bits';
import BuddyFolder from './BuddyFolder';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

// One page: white with a yellow dot when it is the page you are on.
function Item({ item, on, onPress }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={item.label} selected={on} scale={0.985}>
      <Clay fill={on ? 'surface' : 'transparent'} shadow={on ? 'neuSm' : null} radius={18}>
        <Row style={{ gap: 12, minHeight: 40, paddingVertical: 4, paddingHorizontal: 12 }}>
          <Icon name={item.icon} size={19} c={on ? 'brandInk' : 'onBrand'} />
          <Txt v="label" c={on ? 'brandInk' : 'onBrand'} style={{ flex: 1 }}>{item.label}</Txt>
          {on ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.sunEnd }} /> : null}
        </Row>
      </Clay>
    </Press>
  );
}

const Heading = ({ children }) => <Txt v="micro" c="onBrand" accessibilityRole="header" style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 2, letterSpacing: 1.2, fontFamily: FONT.heavy }}>{children}</Txt>;

function FootButton({ icon, label, on, onPress }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={label} selected={on} style={{ flex: 1 }}>
      <Row style={{ gap: 6, minHeight: 40, paddingHorizontal: 6, justifyContent: 'center', borderRadius: 14, backgroundColor: alpha(t.c.onBrand, on ? 0.3 : 0.16) }}>
        <Icon name={icon} size={16} c="onBrand" />
        <Txt v="caption" c="onBrand" style={{ fontFamily: FONT.bold }}>{label}</Txt>
      </Row>
    </Press>
  );
}

export default function Sidebar({ open, onClose, onWorkspaces, onLogOut, name, email }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const width = Math.min(useWindowDimensions().width * 0.8, 300);
  const [shown, setShown] = useState(open); // stays true while it slides away
  const [x] = useState(() => new Animated.Value(0)); // 0 closed, 1 open
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (!shown) return;
    Animated.timing(x, { toValue: open ? 1 : 0, duration: open ? 260 : 200, easing: Easing.out(Easing.cubic), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !open) setShown(false); });
  }, [open, shown, x]);

  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { if (g.dx < -40) onClose(); },
  }));

  const go = (href) => { onClose(); openPage(router, href, pathname); };
  const { prefs } = usePrefs();
  const space = activeWorkspace(prefs);
  const soft = alpha(t.c.onBrand, 0.14);
  const items = (list) => list.map((item) => <Item key={item.id} item={item} on={isHere(item.href, pathname)} onPress={() => go(item.href)} />);

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: x, backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.45) }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal
        style={{ position: 'absolute', top: insets.top + 8, bottom: insets.bottom + 8, left: 8, width, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-width - 32, 0] }) }] }}>
        <Clay fill="coral" shadow="clayBrand" radius={32} style={{ flex: 1, padding: 12, gap: 10 }}>
          <Row style={{ gap: 8 }}>
            <Press onPress={onWorkspaces} label={`Workspace: ${space.name}. Switch workspace`} scale={0.985} style={{ flex: 1, minWidth: 0 }}>
              <Row style={{ gap: 8, minHeight: 44, paddingVertical: 6, paddingHorizontal: 14, borderRadius: 18, backgroundColor: soft }}>
                <Txt v="label" c="onBrand" style={{ flex: 1 }}>{space.name}</Txt>
                <Icon name="chevron-down" size={16} c="onBrand" />
              </Row>
            </Press>
            <Press onPress={onClose} label="Close menu" hitSlop={6} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="chevron-left" c="onBrand" /></Press>
          </Row>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 4 }}>
            <View style={{ alignItems: 'center' }}><BuddyFolder profile={prefs.profile} back={t.c.logo} onPress={() => go('/settings/profile')} /></View>
            <Heading>MAIN</Heading>
            {items(PAGES.filter((p) => p.main))}
            <Heading>WORKSPACE</Heading>
            {items(PAGES.filter((p) => !p.main))}
          </ScrollView>
          <View style={{ gap: 8, padding: 8, borderRadius: 18, backgroundColor: soft }}>
            <Press onPress={() => go('/settings/profile')} label={`${name || 'Your profile'}. View your profile`}>
              <Row style={{ gap: 10 }}>
                <Avatar name={name} profile={prefs.profile} size={36} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="label" c="onBrand">{name || 'Your profile'}</Txt>
                  {email ? <Txt v="micro" c="onBrand" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{email}</Txt> : null}
                </View>
              </Row>
            </Press>
            <Row style={{ gap: 8 }}>
              <FootButton icon="settings" label="Settings" on={isHere('/settings', pathname)} onPress={() => go('/settings')} />
              <FootButton icon="log-out" label="Log out" onPress={onLogOut} />
            </Row>
          </View>
        </Clay>
      </Animated.View>
    </Modal>
  );
}
