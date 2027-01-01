// app.json, with the number of the build when GitHub makes a test file. Every file then has a higher number
// than the last, Android can tell them apart, and Settings shows which one is on the phone.
const n = Number(process.env.BUILD_NUMBER) || 0;

module.exports = ({ config }) => (n ? { ...config, version: `1.0.${n}`, android: { ...config.android, versionCode: n } } : config);
