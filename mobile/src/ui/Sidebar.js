// The list of pages that slides in from the left when the logo is tapped. It covers the app until a page is
// picked, or until it is closed: a tap beside it, a swipe to the left, or Android's back button.
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isHere, openPage, PAGES, SETTINGS } from '@/lib/pages';
import { activeWorkspace, studyLine, usePrefs } from '@/lib/prefs';
import { alpha } from '@/theme/colour';
import { FONT } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Row } from './bits';
import Clay from './Clay';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

function Item({ item, on, onPress }) {
  return (
    <Press onPress={onPress} label={item.label} selected={on} scale={0.985}>
      <Clay fill={on ? 'coral' : 'transparent'} shadow={on ? 'clayBrand' : null} radius={22}>
        <Row style={{ gap: 13, minHeight: 46, paddingVertical: 6, paddingHorizontal: 14 }}>
          <Icon name={item.icon} size={19} c={on ? 'onBrand' : 'muted'} />
          <Txt v="label" c={on ? 'onBrand' : 'ink'} style={{ flex: 1 }}>{item.label}</Txt>
        </Row>
      </Clay>
    </Press>
  );
}

export default function Sidebar({ open, onClose, onWorkspaces, name }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const width = Math.min(useWindowDimensions().width * 0.85, 340);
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
  const line = studyLine(prefs.profile);

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: x, backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.45) }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width, backgroundColor: t.c.canvas, borderTopRightRadius: 32, borderBottomRightRadius: 32, boxShadow: t.shadow.glass, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-width - 24, 0] }) }] }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: 12, paddingBottom: 12 }}>
          <Press onPress={() => go('/settings/profile')} label={`${name || 'Your profile'}. View your profile`} scale={0.985}>
            <Clay fill="coral" shadow="clayBrand" radius={26} style={{ padding: 14, paddingBottom: 26 }}>
              <Row style={{ gap: 12 }}>
                <Avatar name={name} profile={prefs.profile} size={54} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="card" c="onBrand">{name || 'Your profile'}</Txt>
                  <Txt v="bodySm" c="onBrand">View your profile</Txt>
                </View>
              </Row>
            </Clay>
          </Press>
          <Press onPress={onWorkspaces} label={`Workspace: ${space.name}. Switch workspace`} scale={0.985} style={{ marginTop: -14, marginBottom: 10 }}>
            <Clay shadow="neuSm" radius={20} style={{ paddingVertical: 10, paddingHorizontal: 12 }}>
              <Row style={{ gap: 10 }}>
                <Clay fill="brand" shadow={null} radius={11} style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt v="card" c="onBrand" style={{ fontSize: 15, lineHeight: 20 }}>{([...space.name.trim()][0] || 'W').toUpperCase()}</Txt>
                </Clay>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt v="label" style={{ fontFamily: FONT.display }}>{space.name}</Txt>
                  {line ? <Txt v="caption" c="muted">{line}</Txt> : null}
                </View>
                <Icon name="chevron-down" size={16} c="muted" />
              </Row>
            </Clay>
          </Press>
          {PAGES.map((item) => <Item key={item.href} item={item} on={isHere(item.href, pathname)} onPress={() => go(item.href)} />)}
        </ScrollView>
        <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 + insets.bottom, borderTopWidth: 1, borderTopColor: alpha(t.c.ink, 0.1) }}>
          <Item item={SETTINGS} on={isHere(SETTINGS.href, pathname)} onPress={() => go(SETTINGS.href)} />
        </View>
      </Animated.View>
    </Modal>
  );
}
