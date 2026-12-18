import { initializeApp, getApps } from "firebase/app";
import { initializeAuth, getAuth, connectAuthEmulator } from "firebase/auth";
import { initializeFirestore, getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: "AIzaSyAEWkwInvhE5xkgF4ZTqKxWWGlaHsTW-TE",
  authDomain: "wordwise-695a3.firebaseapp.com",
  projectId: "wordwise-695a3",
  storageBucket: "wordwise-695a3.firebasestorage.app",
  messagingSenderId: "549372255118",
  appId: "1:549372255118:web:251b7fc0362f0bf11fa2df",
  measurementId: "G-0JWZ19D907",
};

// getReactNativePersistence is exported by the RN build of firebase/auth
// (resolved via metro.config.js custom resolver) but not in TS types, so use require.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { getReactNativePersistence } = require("firebase/auth");

const isNew = getApps().length === 0;
const app = isNew ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = isNew
  ? initializeAuth(app, {
      persistence: getReactNativePersistence(ReactNativeAsyncStorage),
    })
  : getAuth(app);

// ignoreUndefinedProperties: synced Word objects (bookmarks) carry optional fields
// (audioUrl, example, etc.) that are often undefined — Firestore otherwise
// rejects writes containing them outright. initializeFirestore throws if
// called twice on the same app (e.g. Fast Refresh re-evaluating this
// module), so only call it the first time, same as the auth setup above.
export const db = isNew
  ? initializeFirestore(app, { ignoreUndefinedProperties: true })
  : getFirestore(app);

// Dev-only: point at the local Firebase emulators so sync and rules can be
// exercised without touching production. Enable with
// EXPO_PUBLIC_FIREBASE_EMULATOR=1 when starting Metro.
if (__DEV__ && isNew && process.env.EXPO_PUBLIC_FIREBASE_EMULATOR === "1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}
