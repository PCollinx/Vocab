/**
 * Shared Word Cache
 *
 * A thin Firestore-backed cache in front of the live dictionary API. The
 * first user to request a word pays the cost of the live lookup; every
 * user after that (across the whole app, not just this device) gets it
 * back instantly from Firestore instead of hitting a third-party API that
 * has real, observed outages.
 *
 * Deliberately not a server: no Cloud Functions, no billing plan required —
 * just a shared read-mostly collection on the free Firestore tier, written
 * to directly by signed-in clients (see firestore.rules for the write shape
 * it enforces).
 */

import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { Word } from '../types';

const COLLECTION = 'words';

/**
 * Look up a word in the shared cache. Returns null on a cache miss OR on
 * any error (offline, rules rejection, etc.) — callers should always treat
 * this as "try the live API next", never as a hard failure.
 */
export async function getCachedWord(wordId: string): Promise<Word | null> {
  try {
    const snap = await getDoc(doc(db, COLLECTION, wordId));
    if (!snap.exists()) return null;
    const { cachedAt, ...word } = snap.data() as Word & { cachedAt?: unknown };
    return word as Word;
  } catch {
    return null;
  }
}

/**
 * Best-effort write-through to the shared cache after a successful live
 * fetch. Fire-and-forget: caching is a nice-to-have for the next reader,
 * never something the current request should wait on or fail because of.
 */
export function cacheWordRemotely(wordId: string, word: Word): void {
  setDoc(doc(db, COLLECTION, wordId), { ...word, cachedAt: serverTimestamp() }).catch(() => {});
}
