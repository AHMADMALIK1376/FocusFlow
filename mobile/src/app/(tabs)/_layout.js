import React from 'react';
import { Tabs } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';
import TabBar, { TABS } from '@/ui/TabBar';

function Bar({ state, emitter, navigateToTab }) {
  const current = state.routes[state.index].name;
  return (
    <TabBar current={current} onPress={(tab) => {
      const route = state.routes.find((r) => r.name === tab.id);
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (current !== tab.id && !event.defaultPrevented) navigateToTab(route.key);
    }} />
  );
}

// Back on any tab goes to Today, and Back on Today leaves the app.
export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs backBehavior="initialRoute" tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.c.canvas } }}>
      {TABS.map((x) => <Tabs.Screen key={x.id} name={x.id} options={{ title: x.label }} />)}
    </Tabs>
  );
}
