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
    // React Compiler rules, kept as warnings. Hold Animated values in
    // `useState(() => new Animated.Value(0))` rather than reading a ref during
    // render, and set state from callbacks rather than directly in an effect.
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    // Jest's mock factories have to require() inside the factory.
    files: ['jest.setup.ts', '**/__tests__/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['scripts/**', '*.config.js', 'tests/**/*.js'],
    languageOptions: { globals: globals.node },
  },
]);
