import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const app = initializeApp({ apiKey: 'fake', projectId: 'demo-wordwise', authDomain: 'demo-wordwise.firebaseapp.com' });
export const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
connectFirestoreEmulator(db, '127.0.0.1', 8080);
