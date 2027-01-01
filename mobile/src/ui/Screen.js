import React, { forwardRef } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { GUTTER } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { IconButton } from './Button';
import { Beside, Row } from './bits';
import LogoMenu from './LogoMenu';
import Bell from './Bell';
import TabBar from './TabBar';
import { LoadError, Loading, StaleBanner } from './Status';
import Txt from './Txt';

// The frame of every screen: safe edges, scrolling, pull to refresh, and the loading and error states.
// `logo` puts the logo, which opens the sidebar, and the notifications bell at the top of the page. `data` is what useData/useAll returned. `dock` stays at the bottom (the main button of a form).
const Screen = forwardRef(function Screen({ children, data, logo, dock, tab, tabs: isTab, gap = 20, decor, head, loadingTiles, onRefresh, contentStyle }, ref) {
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
        contentContainerStyle={[{ flexGrow: 1, paddingTop: insets.top + (logo ? 10 : 24), paddingHorizontal: GUTTER, paddingBottom: bottom, gap, width: '100%', maxWidth: 640, alignSelf: 'center' }, contentStyle]}
        refreshControl={reload ? <RefreshControl refreshing={false} onRefresh={reload} colors={[t.c.brand]} progressBackgroundColor={t.c.surface} progressViewOffset={insets.top} /> : undefined}
      >
        {logo ? <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}><LogoMenu /><Bell /></Row> : null}
        {head}
        {data?.error ? <LoadError error={data.error} onRetry={data.reload} busy={data.refreshing} />
          : data?.loading ? <Loading tiles={loadingTiles} />
            : <>{data ? <StaleBanner error={data.stale} savedAt={data.savedAt} onRetry={data.reload} /> : null}{typeof children === 'function' ? children() : children}</>}
      </ScrollView>
      {dock && !data?.error && !data?.loading ? (
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: tabs ? 88 + insets.bottom : 16 + insets.bottom, width: '100%', maxWidth: 640, alignSelf: 'center', gap: 8 }}>{dock}</View>
      ) : null}
      {tab ? <TabBar current={tab} /> : null}
    </KeyboardAvoidingView>
  );
});
export default Screen;

export const goBack = (fallback = '/') => (router.canGoBack() ? router.back() : router.replace(fallback));

// The light edge under the big titles.
export const useRaised = () => (useTheme().scheme === 'dark' ? null : { textShadowColor: 'rgba(255, 255, 255, 0.85)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0.5 });

// A back button, the screen's name, and room for a button on the right.
export function BackHeader({ title, sub, onBack, right, dot, icon = 'chevron-left' }) {
  const raised = useRaised();
  return (
    <Row style={{ justifyContent: 'space-between', gap: 12 }}>
      <Row style={{ gap: 12, flex: 1, minWidth: 0 }}>
        <IconButton icon={icon} label={icon === 'x' ? 'Close' : 'Back'} onPress={onBack || (() => goBack())} />
        {dot}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt v="title" style={raised} accessibilityRole="header">{title}</Txt>
          {sub ? <Txt v="caption" c="muted">{sub}</Txt> : null}
        </View>
      </Row>
      {right}
    </Row>
  );
}

export function ScreenTitle({ title, sub, right }) {
  const raised = useRaised();
  return (
    <Row style={{ gap: 12, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt v="screen" style={raised} accessibilityRole="header">{title}</Txt>
        {sub ? <Txt c="muted" style={{ marginTop: 4 }}>{sub}</Txt> : null}
      </View>
      {right}
    </Row>
  );
}

export const Section = ({ title, right, children }) => (
  <View style={{ gap: 8 }}>
    <Row style={{ justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4 }}>
      <Txt v="head" accessibilityRole="header">{title}</Txt>
      {right}
    </Row>
    {children}
  </View>
);

// Two cards beside each other, as high as the highest.
export const Grid2 = ({ children }) => <Beside.Provider value><View style={{ flexDirection: 'row', gap: 12 }}>{React.Children.map(children, (ch) => (ch ? <View style={{ flex: 1, minWidth: 0 }}>{ch}</View> : null))}</View></Beside.Provider>;

// Any number of cards in rows of two. One left over takes the whole row.
export function Pairs({ children }) {
  const list = React.Children.toArray(children).filter(Boolean);
  const rows = [];
  for (let i = 0; i < list.length; i += 2) rows.push(list.slice(i, i + 2));
  return <View style={{ gap: 14 }}>{rows.map((pair) => <Grid2 key={pair[0].key}>{pair}</Grid2>)}</View>;
}
