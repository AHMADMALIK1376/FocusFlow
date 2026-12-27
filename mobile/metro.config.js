const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The pure study logic (GPA, timetable, scanner parsers...) is shared with the web app
// from ../frontend/src, so a rule is written once. Only these folders are visible.
const web = path.resolve(__dirname, '../frontend/src');
config.watchFolders = ['features', 'design', 'preferences', 'components/subjects'].map((d) => path.join(web, d));
// Those files live outside this folder, so tell Metro where their packages are.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

// The web's scanner rules sit in the same files as their web editors. Here the editors are never drawn:
// their building blocks become empty, and saving goes through this app's own server calls.
const stand = (name) => path.join(__dirname, 'src/web', name);
const STAND_INS = [[/(^|\/)components\/ui$/, stand('ui.js')], [/^lucide-react$/, stand('ui.js')], [/(^|\/)services\/api$/, stand('api.js')]];
config.resolver.resolveRequest = (context, name, platform) => {
  const hit = context.originModulePath.startsWith(web) && STAND_INS.find(([re]) => re.test(name));
  return hit ? { type: 'sourceFile', filePath: hit[1] } : context.resolveRequest(context, name, platform);
};

module.exports = config;
