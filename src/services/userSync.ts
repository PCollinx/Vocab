/**
 * Per-user cloud sync
 *
 * Firestore layout:
 *   users/{uid}                  profile + stats (one small doc)
 *   users/{uid}/learned/{wordId} one doc per learned word (WordProgress)
 *   users/{uid}/bookmarks/{id}   one doc per bookmarked Word
 *
 * Per-item subcollections keep every document small no matter how many words
 * a user learns, and make unions/deletes per item instead of rewriting arrays.
 *
 * On sign-in, `syncedUid` (persisted locally) decides how local and remote
 * data combine:
 *   - null           local data is a guest's or pre-sync → merge into account
 *   - same uid       this device already syncs this account → remote is
 *                    authoritative for bookmarks; learned words are unioned
 *   - different uid  local data belongs to someone else → replace with remote
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { useAppStore } from '../store/appStore';
import type { Word, WordProgress } from '../types';

const QUIZ_HISTORY_LIMIT = 50;
const STATS_DEBOUNCE_MS = 1500;
const BATCH_LIMIT = 450;

type State = ReturnType<typeof useAppStore.getState>;

interface RemoteProfile {
  name?: string | null;
  bio?: string;
  age?: number | null;
  currentStreak?: number;
  longestStreak?: number;
  totalWordsLearned?: number;
  lastActiveDate?: string | null;
  dailyGoal?: number;
  quizHistory?: State['quizHistory'];
}

const userDoc = (uid: string) => doc(db, 'users', uid);
const learnedCol = (uid: string) => collection(db, 'users', uid, 'learned');
const bookmarksCol = (uid: string) => collection(db, 'users', uid, 'bookmarks');
const docId = (id: string) => encodeURIComponent(id.toLowerCase());

/** Firestore rejects `undefined`; the app's Word objects often carry some. */
function clean<T extends object>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

function profileFromState(s: State): RemoteProfile {
  return {
    name: s.userName,
    bio: s.userBio,
    age: s.userAge,
    currentStreak: s.currentStreak,
    longestStreak: s.longestStreak,
    totalWordsLearned: s.totalWordsLearned,
    lastActiveDate: s.lastActiveDate,
    dailyGoal: s.dailyGoal,
    quizHistory: s.quizHistory.slice(-QUIZ_HISTORY_LIMIT),
  };
}

async function commitInChunks(ops: Array<(b: ReturnType<typeof writeBatch>) => void>) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach(op => op(batch));
    await batch.commit();
  }
}

function newerProgress(a: WordProgress, b: WordProgress): WordProgress {
  return (a.lastReviewed ?? '') >= (b.lastReviewed ?? '') ? a : b;
}

// ─── Live push of local changes ─────────────────────────────────────────────

let activeUid: string | null = null;
let applyingRemote = false;
let unsubscribeStore: (() => void) | null = null;
let statsTimer: ReturnType<typeof setTimeout> | null = null;

function pushProfileNow(uid: string) {
  if (statsTimer) {
    clearTimeout(statsTimer);
    statsTimer = null;
  }
  return setDoc(
    userDoc(uid),
    { ...clean(profileFromState(useAppStore.getState())), updatedAt: serverTimestamp() },
    { merge: true },
  );
}

function scheduleProfilePush(uid: string) {
  if (statsTimer) clearTimeout(statsTimer);
  statsTimer = setTimeout(() => {
    statsTimer = null;
    pushProfileNow(uid).catch(() => {});
  }, STATS_DEBOUNCE_MS);
}

const PROFILE_KEYS: (keyof State)[] = [
  'userName', 'userBio', 'userAge', 'currentStreak', 'longestStreak',
  'totalWordsLearned', 'lastActiveDate', 'dailyGoal', 'quizHistory',
];

function onStoreChange(state: State, prev: State) {
  const uid = activeUid;
  if (!uid || applyingRemote) return;

  if (state.learnedWords !== prev.learnedWords) {
    const before = new Map(prev.learnedWords.map(w => [w.wordId, w]));
    for (const w of state.learnedWords) {
      if (before.get(w.wordId) !== w) {
        setDoc(doc(learnedCol(uid), docId(w.wordId)), clean(w)).catch(() => {});
      }
    }
  }

  if (state.bookmarkedWords !== prev.bookmarkedWords) {
    const now = new Set(state.bookmarkedWords.map(w => w.id));
    const before = new Set(prev.bookmarkedWords.map(w => w.id));
    for (const w of state.bookmarkedWords) {
      if (!before.has(w.id)) setDoc(doc(bookmarksCol(uid), docId(w.id)), clean(w)).catch(() => {});
    }
    for (const id of before) {
      if (!now.has(id)) deleteDoc(doc(bookmarksCol(uid), docId(id))).catch(() => {});
    }
  }

  if (PROFILE_KEYS.some(k => state[k] !== prev[k])) scheduleProfilePush(uid);
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** Pull the account's data, combine it with what's on this device, push the result. */
export async function pullAndMerge(uid: string): Promise<void> {
  const [profileSnap, learnedSnap, bookmarkSnap] = await Promise.all([
    getDoc(userDoc(uid)),
    getDocs(learnedCol(uid)),
    getDocs(bookmarksCol(uid)),
  ]);
  const remote = (profileSnap.data() ?? {}) as RemoteProfile;
  const remoteLearned = learnedSnap.docs.map(d => d.data() as WordProgress);
  const remoteBookmarks = bookmarkSnap.docs.map(d => d.data() as Word);
  const hasRemote = profileSnap.exists();

  const local = useAppStore.getState();
  const mode: 'merge' | 'same' | 'replace' =
    local.syncedUid === null ? 'merge' : local.syncedUid === uid ? 'same' : 'replace';

  // Learned words only ever grow, so union is right except when the local
  // data belongs to a different account.
  const learnedMap = new Map<string, WordProgress>();
  remoteLearned.forEach(w => learnedMap.set(w.wordId, w));
  if (mode !== 'replace') {
    local.learnedWords.forEach(w => {
      const r = learnedMap.get(w.wordId);
      learnedMap.set(w.wordId, r ? newerProgress(w, r) : w);
    });
  }
  const learnedWords = [...learnedMap.values()];

  // Bookmarks can be removed, so only a guest's local list is merged in;
  // otherwise the account's list is the truth.
  const bookmarkMap = new Map<string, Word>();
  remoteBookmarks.forEach(w => bookmarkMap.set(w.id, w));
  if (mode === 'merge') local.bookmarkedWords.forEach(w => bookmarkMap.set(w.id, w));
  const bookmarkedWords = [...bookmarkMap.values()];

  const useLocalStats = mode !== 'replace';
  const localNewer = (local.lastActiveDate ?? '') >= (remote.lastActiveDate ?? '');
  const streakFromLocal = useLocalStats && (localNewer || !hasRemote);

  const merged: Partial<State> = {
    learnedWords,
    bookmarkedWords,
    totalWordsLearned: Math.max(
      learnedWords.length,
      remote.totalWordsLearned ?? 0,
      useLocalStats ? local.totalWordsLearned : 0,
    ),
    longestStreak: Math.max(remote.longestStreak ?? 0, useLocalStats ? local.longestStreak : 0),
    currentStreak: streakFromLocal ? local.currentStreak : remote.currentStreak ?? 0,
    lastActiveDate: streakFromLocal ? local.lastActiveDate : remote.lastActiveDate ?? null,
    quizHistory: (mode === 'merge'
      ? [...(remote.quizHistory ?? []), ...local.quizHistory]
      : useLocalStats && !hasRemote ? local.quizHistory : remote.quizHistory ?? []
    ).sort((a, b) => a.date.localeCompare(b.date)).slice(-QUIZ_HISTORY_LIMIT),
    userBio: remote.bio ?? (useLocalStats ? local.userBio : 'Vocabulary enthusiast'),
    userAge: remote.age ?? (useLocalStats ? local.userAge : null),
    dailyGoal: remote.dailyGoal ?? local.dailyGoal,
    ...(remote.name ? { userName: remote.name } : mode === 'replace' ? { userName: null } : {}),
    syncedUid: uid,
  };
  merged.longestStreak = Math.max(merged.longestStreak ?? 0, merged.currentStreak ?? 0);

  applyingRemote = true;
  try {
    useAppStore.setState(merged);
  } finally {
    applyingRemote = false;
  }

  // Push whatever the account was missing.
  const remoteLearnedById = new Map(remoteLearned.map(w => [w.wordId, w]));
  const remoteBookmarkIds = new Set(remoteBookmarks.map(w => w.id));
  const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
  learnedWords.forEach(w => {
    if (remoteLearnedById.get(w.wordId) !== w) {
      ops.push(b => b.set(doc(learnedCol(uid), docId(w.wordId)), clean(w)));
    }
  });
  bookmarkedWords.forEach(w => {
    if (!remoteBookmarkIds.has(w.id)) ops.push(b => b.set(doc(bookmarksCol(uid), docId(w.id)), clean(w)));
  });
  await commitInChunks(ops);
  await pushProfileNow(uid);
}

/** Begin syncing for a signed-in user: reconcile once, then push changes as they happen. */
export async function startSync(uid: string): Promise<void> {
  if (activeUid === uid) return;
  stopSync();
  activeUid = uid;
  unsubscribeStore = useAppStore.subscribe(onStoreChange);
  try {
    await pullAndMerge(uid);
  } catch (error) {
    if (__DEV__) console.error('[sync] initial pull failed:', error);
  }
}

export function stopSync(): void {
  unsubscribeStore?.();
  unsubscribeStore = null;
  if (statsTimer) clearTimeout(statsTimer);
  statsTimer = null;
  activeUid = null;
}

/** Write any pending profile/stats change now (call before signing out). */
export async function flushSync(): Promise<void> {
  if (activeUid && statsTimer) await pushProfileNow(activeUid).catch(() => {});
}

/** Delete everything stored for this user. Must run while still signed in. */
export async function deleteRemoteUserData(uid: string): Promise<void> {
  stopSync();
  const [learnedSnap, bookmarkSnap] = await Promise.all([
    getDocs(learnedCol(uid)),
    getDocs(bookmarksCol(uid)),
  ]);
  const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
  learnedSnap.docs.forEach(d => ops.push(b => b.delete(d.ref)));
  bookmarkSnap.docs.forEach(d => ops.push(b => b.delete(d.ref)));
  ops.push(b => b.delete(userDoc(uid)));
  await commitInChunks(ops);
}
