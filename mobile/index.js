// The Room share test is its own small app (see app.config.js). Everyone else gets FocusFlow.
if (process.env.EXPO_PUBLIC_ROOM_TEST === '1') {
  require('expo').registerRootComponent(require('./src/roomTest/App').default);
} else {
  require('./src/lib/lmsWatch');
  require('expo-router/entry');
}
