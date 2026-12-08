// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'ios/*', 'android/*', 'coverage/*'],
  },
  {
    // React Compiler rules. The app doesn't use the compiler, and
    // `useRef(new Animated.Value(0)).current` is React Native's documented
    // Animated pattern, so these stay visible as warnings rather than errors.
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['scripts/**', '*.config.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
]);
