// app.json, with the number of the build when GitHub makes a test file. Every file then has a higher number
// than the last, Android can tell them apart, and Settings shows which one is on the phone.
const n = Number(process.env.BUILD_NUMBER) || 0;

// The Room share test has its own name and id, so it is installed beside FocusFlow and never replaces it.
const roomTest = (config) => ({ ...config, name: 'Room share test', scheme: 'roomtest', android: { ...config.android, package: 'com.ahmadmalik.focusflow.roomtest' } });

module.exports = ({ config }) => {
  const app = process.env.EXPO_PUBLIC_ROOM_TEST === '1' ? roomTest(config) : config;
  return n ? { ...app, version: `1.0.${n}`, android: { ...app.android, versionCode: n } } : app;
};
