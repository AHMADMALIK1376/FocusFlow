const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The pure study logic (GPA, timetable, scanner parsers...) is shared with the web app
// from ../frontend/src, so a rule is written once. Only these folders are visible.
const web = path.resolve(__dirname, '../frontend/src');
config.watchFolders = ['features', 'design', 'preferences'].map((d) => path.join(web, d));
// Those files live outside this folder, so tell Metro where their packages are.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
