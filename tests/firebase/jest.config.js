// Runs against the Firebase emulators: `npm run test:firebase`.
module.exports = {
  rootDir: '../..',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/firebase/**/*.test.ts'],
  transform: { '\\.[jt]sx?$': 'babel-jest' },
  // userSync's real imports are swapped for emulator/test doubles.
  moduleNameMapper: {
    '^\\./firebase$': '<rootDir>/tests/firebase/support/firebase.ts',
    '^\\.\\./store/appStore$': '<rootDir>/tests/firebase/support/appStore.ts',
  },
  testTimeout: 20000,
};
