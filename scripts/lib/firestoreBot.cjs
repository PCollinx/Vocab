/**
 * Shared helper for one-off Firestore seeding scripts (see ../backfill*.cjs).
 *
 * firestore.rules requires sign-in to write cache entries — the same rule
 * every real user's device satisfies once logged in, no special privilege
 * involved. These scripts create a throwaway account with a random,
 * in-memory-only password to satisfy that, then delete the account when
 * done. No credential is ever written to disk or reused between runs.
 */
const crypto = require('crypto');
const { initializeApp, getApps } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword, deleteUser } = require('firebase/auth');
const { getFirestore } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: 'AIzaSyAEWkwInvhE5xkgF4ZTqKxWWGlaHsTW-TE',
  authDomain: 'wordwise-695a3.firebaseapp.com',
  projectId: 'wordwise-695a3',
  storageBucket: 'wordwise-695a3.firebasestorage.app',
  messagingSenderId: '549372255118',
  appId: '1:549372255118:web:251b7fc0362f0bf11fa2df',
};

function init() {
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return { auth: getAuth(app), db: getFirestore(app) };
}

async function createThrowawayAccount(auth) {
  const suffix = crypto.randomBytes(6).toString('hex');
  const email = `wordcache-backfill-${suffix}@wordwise-695a3.firebaseapp.com`;
  const password = crypto.randomBytes(18).toString('base64');
  await createUserWithEmailAndPassword(auth, email, password);
}

async function cleanupThrowawayAccount(auth) {
  if (auth.currentUser) {
    await deleteUser(auth.currentUser).catch(() => {});
  }
}

module.exports = { init, createThrowawayAccount, cleanupThrowawayAccount };
