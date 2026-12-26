import React, { forwardRef } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { Row } from './bits';
import TabBar from './TabBar';
import { LoadError, Loading, StaleBanner } from './Status';
import Txt from './Txt';

// The frame of every screen: safe edges, scrolling, pull to refresh, and the loading and error states.
// `data` is what useData/useAll returned. `dock` stays at the bottom (the main button of a form).
const Screen = forwardRef(function Screen({ children, data, dock, tab, tabs: isTab, gap = 20, decor, head, loadingTiles, onRefresh, contentStyle }, ref) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const reload = onRefresh === undefined ? data?.reload : onRefresh;
  const tabs = isTab || tab; // `tab`: a deeper screen that still shows the bar, with this tab lit
  const bottom = tabs && !dock ? (isTab ? 156 : 120) : dock ? 24 : 32 + insets.bottom;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: t.c.canvas, overflow: 'hidden' }}>
      {decor}
      <ScrollView
        ref={ref}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ flexGrow: 1, paddingTop: insets.top + 24, paddingHorizontal: 16, paddingBottom: bottom, gap, width: '100%', maxWidth: 640, alignSelf: 'center' }, contentStyle]}
        refreshControl={reload ? <RefreshControl refreshing={false} onRefresh={reload} colors={[t.c.brand]} progressBackgroundColor={t.c.surface} progressViewOffset={insets.top} /> : undefined}
      >
        {head}
        {data?.error ? <LoadError error={data.error} onRetry={data.reload} busy={data.refreshing} />
          : data?.loading ? <Loading tiles={loadingTiles} />
            : <>{data ? <StaleBanner error={data.stale} savedAt={data.savedAt} onRetry={data.reload} /> : null}{typeof children === 'function' ? children() : children}</>}
      </ScrollView>
      {dock && !data?.error && !data?.loading ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: tabs ? 88 + insets.bottom : 16 + insets.bottom, width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8 }}>{dock}</View>
      ) : null}
      {tab ? <TabBar current={tab} /> : null}
    </KeyboardAvoidingView>
  );
});
export default Screen;

export const goBack = (fallback = '/') => (router.canGoBack() ? router.back() : router.replace(fallback));

// A back button, the screen's name, and room for a button on the right.
export function BackHeader({ title, onBack, right, dot, icon = 'chevron-left' }) {
  return (
    <Row style={{ justifyContent: 'space-between', gap: 12 }}>
      <Row style={{ gap: 12, flex: 1, minWidth: 0 }}>
        <IconButton icon={icon} label={icon === 'x' ? 'Close' : 'Back'} onPress={onBack || (() => goBack())} />
        {dot}
        <Txt v="title" style={{ flex: 1 }} numberOfLines={2} accessibilityRole="header">{title}</Txt>
      </Row>
      {right}
    </Row>
  );
}

export function ScreenTitle({ title, sub, right }) {
  return (
    <Row style={{ gap: 12, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="screen" accessibilityRole="header">{title}</Txt>
        {sub ? <Txt c="muted" style={{ marginTop: 4 }}>{sub}</Txt> : null}
      </View>
      {right}
    </Row>
  );
}

export const Section = ({ title, right, children, small }) => (
  <View style={{ gap: 8 }}>
    <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 }}>
      <Txt v={small ? 'card' : 'section'} accessibilityRole="header">{title}</Txt>
      {right}
    </Row>
    {children}
  </View>
);

export const Grid2 = ({ children }) => <View style={{ flexDirection: 'row', gap: 12 }}>{React.Children.map(children, (ch) => (ch ? <View style={{ flex: 1, minWidth: 0 }}>{ch}</View> : null))}</View>;
