// Gives the app one launcher icon for each ready-made colour. Every icon is a second name for the same app
// (activity-alias); only the coral one is on at first, and modules/app-icon switches them.
// Never take a name out of icons.json: a phone that has it switched on would lose the app from its home screen.
const { withAndroidManifest } = require('expo/config-plugins');
const ICONS = require('../modules/app-icon/icons.json');

const LAUNCHER = 'android.intent.category.LAUNCHER';
const isLauncher = (f) => (f.category || []).some((c) => c.$['android:name'] === LAUNCHER);

function addIcons(manifest) {
  const app = manifest.manifest.application[0];
  const main = app.activity.find((a) => a.$['android:name'] === '.MainActivity');
  main['intent-filter'] = main['intent-filter'].filter((f) => !isLauncher(f));
  app['activity-alias'] = [
    ...(app['activity-alias'] || []).filter((a) => !a.$['android:name'].startsWith('.Icon_')),
    ...ICONS.map((id, i) => ({
      $: {
        'android:name': `.Icon_${id}`, 'android:targetActivity': '.MainActivity', 'android:exported': 'true', 'android:enabled': String(i === 0),
        'android:label': '@string/app_name', 'android:icon': i ? `@mipmap/app_icon_${id}` : '@mipmap/ic_launcher', 'android:roundIcon': i ? `@mipmap/app_icon_${id}` : '@mipmap/ic_launcher_round',
      },
      'intent-filter': [{ action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }], category: [{ $: { 'android:name': LAUNCHER } }] }],
    })),
  ];
  return manifest;
}

module.exports = (config) => withAndroidManifest(config, (c) => { c.modResults = addIcons(c.modResults); return c; });
module.exports.addIcons = addIcons;
