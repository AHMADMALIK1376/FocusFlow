// The list of pages that slides in from the left when the logo is tapped. It covers the app until a page is
// picked, or until it is closed: a tap beside it, a swipe to the left, or Android's back button.
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isHere, openPage, PAGES, SETTINGS } from '@/lib/pages';
import { studyLine } from '@/lib/prefs';
import { alpha } from '@/theme/colour';
import { useTheme } from '@/theme/ThemeProvider';
import { Avatar, Row } from './bits';
import Icon from './Icon';
import Press from './Press';
import Txt from './Txt';

function Item({ item, on, onPress }) {
  const t = useTheme();
  return (
    <Press onPress={onPress} label={item.label} selected={on} scale={0.985}>
      <Row style={{ gap: 16, minHeight: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: on ? t.c.blush : 'transparent' }}>
        <Icon name={item.icon} size={22} c={on ? 'brandInk' : 'ink'} />
        <Txt v="label" c={on ? 'brandInk' : 'ink'} style={{ fontSize: 16, flex: 1, fontFamily: on ? 'Nunito_800ExtraBold' : 'Nunito_700Bold' }}>{item.label}</Txt>
      </Row>
    </Press>
  );
}

export default function Sidebar({ open, onClose, name, profile }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const width = Math.min(useWindowDimensions().width * 0.86, 360);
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
  const line = studyLine(profile);
  const rule = <View style={{ height: 1, backgroundColor: alpha(t.c.ink, 0.1), marginVertical: 12, marginHorizontal: 16 }} />;

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: x, backgroundColor: alpha(t.scheme === 'dark' ? t.c.shade : t.c.ink, 0.45) }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View {...pan.panHandlers} accessibilityViewIsModal
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width, backgroundColor: t.c.surface, borderTopRightRadius: 32, borderBottomRightRadius: 32, boxShadow: t.shadow.glass, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-width - 24, 0] }) }] }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 12, paddingBottom: 12 }}>
          <Press onPress={() => go('/settings/profile')} label={`${name || 'Your profile'}. View profile`} style={{ paddingHorizontal: 16, gap: 12 }}>
            <Avatar name={name} profile={profile} size={64} />
            <View style={{ gap: 2 }}>
              <Txt v="card" style={{ fontSize: 22, lineHeight: 28 }} numberOfLines={2}>{name || 'Your profile'}</Txt>
              {line ? <Txt v="bodySm" c="muted" numberOfLines={2}>{line}</Txt> : null}
              <Txt v="label" c="brandInk" style={{ marginTop: 4 }}>View profile</Txt>
            </View>
          </Press>
          {PAGES.map((group) => (
            <View key={group.title || 'main'}>
              {rule}
              {group.title ? <Txt v="overline" c="muted" style={{ textTransform: 'uppercase', paddingHorizontal: 16, paddingBottom: 4 }}>{group.title}</Txt> : null}
              {group.items.map((item) => <Item key={item.href} item={item} on={isHere(item.href, pathname)} onPress={() => go(item.href)} />)}
            </View>
          ))}
        </ScrollView>
        <View style={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: alpha(t.c.ink, 0.1) }}>
          <Item item={SETTINGS} on={isHere(SETTINGS.href, pathname)} onPress={() => go(SETTINGS.href)} />
        </View>
      </Animated.View>
    </Modal>
  );
}
