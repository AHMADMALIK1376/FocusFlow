const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', 'android/*', '.expo/*'] },
  { settings: { 'import/resolver': { node: { extensions: ['.js', '.android.js'] } } }, rules: { 'import/no-unresolved': 'off', 'import/namespace': 'off', 'react/no-unescaped-entities': 'off', 'react/display-name': 'off', 'react-hooks/set-state-in-effect': 'off' } },
]);
