// The website's sidebar, sliding in from the left when the logo is tapped. It covers the app until a page is
// picked, or until it is closed: a tap beside it, a swipe to the left, or Android's back button.
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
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

export default function Sidebar({ open, onClose, onWorkspaces, name, email }) {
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

  const [find, setFind] = useState('');
  const [pan] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dx < -12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_, g) => { if (g.dx < -40) onClose(); },
  }));

  const go = (href) => { setFind(''); onClose(); openPage(router, href, pathname); };
  const { prefs } = usePrefs();
  const space = activeWorkspace(prefs);
  const word = find.trim().toLowerCase();
  const found = word ? PAGES.filter((p) => p.label.toLowerCase().includes(word)) : null;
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
          <Row style={{ gap: 8, minHeight: 42, paddingHorizontal: 14, borderRadius: 18, backgroundColor: soft }}>
            <Icon name="search" size={17} c="onBrand" />
            <TextInput value={find} onChangeText={setFind} placeholder="Search" placeholderTextColor={alpha(t.c.onBrand, 0.8)} accessibilityLabel="Search pages" returnKeyType="go" autoCorrect={false}
              onSubmitEditing={() => { if (found?.length) go(found[0].href); }}
              style={{ flex: 1, minWidth: 0, paddingVertical: 8, fontFamily: FONT.semi, fontSize: 14, color: t.c.onBrand, outlineStyle: 'none' }} />
          </Row>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 4 }}>
            {found ? (found.length ? items(found) : <Txt v="bodySm" c="onBrand" style={{ padding: 12 }}>No page with that name</Txt>) : (
              <>
                <View style={{ alignItems: 'center' }}><BuddyFolder profile={prefs.profile} back={t.c.logo} onPress={() => go('/settings/profile')} /></View>
                <Heading>MAIN</Heading>
                {items(PAGES.filter((p) => p.main))}
                <Heading>WORKSPACE</Heading>
                {items(PAGES.filter((p) => !p.main))}
              </>
            )}
          </ScrollView>
          <Row style={{ gap: 10, padding: 8, borderRadius: 18, backgroundColor: soft }}>
            <Press onPress={() => go('/settings/profile')} label={`${name || 'Your profile'}. View your profile`} style={{ flex: 1, minWidth: 0 }}>
              <Row style={{ gap: 10 }}>
                <Avatar name={name} profile={prefs.profile} size={38} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="label" c="onBrand">{name || 'Your profile'}</Txt>
                  {email ? <Txt v="micro" c="onBrand" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{email}</Txt> : null}
                </View>
              </Row>
            </Press>
            <Press onPress={() => go('/settings')} label="Settings" hitSlop={6} style={{ width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isHere('/settings', pathname) ? alpha(t.c.onBrand, 0.25) : 'transparent' }}><Icon name="settings" size={18} c="onBrand" /></Press>
          </Row>
        </Clay>
      </Animated.View>
    </Modal>
  );
}
