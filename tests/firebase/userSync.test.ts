// The steps share one emulator session and run in order, like a user across devices and accounts.
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { auth, db } from './support/firebase';
import { useAppStore, blank } from './support/appStore';
import * as sync from '../../src/services/userSync';

const set = (s: object) => useAppStore.setState(s);
const st = () => useAppStore.getState();
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

const remote = async (uid: string) => ({
  profile: (await getDoc(doc(db, 'users', uid))).data(),
  learned: (await getDocs(collection(db, 'users', uid, 'learned'))).docs.map(d => d.data().wordId).sort(),
  bookmarks: (await getDocs(collection(db, 'users', uid, 'bookmarks'))).docs.map(d => d.data().id).sort(),
});
const prog = (w: string, when = '2026-12-08T10:00:00.000Z', times = 1) => ({
  wordId: w, learned: true, masteryLevel: times, lastReviewed: when, timesReviewed: times, timesCorrect: times,
});
const word = (w: string) => ({
  id: `${w}-everyday`, word: w, partOfSpeech: 'noun', pronunciation: '', definition: 'd',
  synonyms: [], antonyms: [], category: 'everyday', difficulty: 'easy', audioUrl: undefined,
});
const logout = async () => {
  await sync.flushSync();
  sync.stopSync();
  await signOut(auth);
  set(blank());
};

const stamp = Date.now();
const emailA = `a${stamp}@test.dev`;
const emailB = `b${stamp}@test.dev`;
let a = '';
let b = '';

afterAll(async () => {
  sync.stopSync();
  await signOut(auth);
});

it('uploads guest progress when a guest creates an account', async () => {
  set({
    ...blank(), learnedWords: [prog('cutting')], bookmarkedWords: [word('cutting')],
    totalWordsLearned: 1, currentStreak: 1, longestStreak: 1, lastActiveDate: '2026-12-08',
    quizHistory: [{ date: '2026-12-08T10:00:00Z', score: 4, total: 5 }],
  });
  a = (await createUserWithEmailAndPassword(auth, emailA, 'secret123')).user.uid;
  await sync.startSync(a);

  const r = await remote(a);
  expect(r.learned).toEqual(['cutting']);
  expect(r.bookmarks).toEqual(['cutting-everyday']);
  expect(r.profile).toMatchObject({ currentStreak: 1, totalWordsLearned: 1 });
  expect(r.profile?.quizHistory).toHaveLength(1);
  expect(st().syncedUid).toBe(a);
});

it('pushes live changes', async () => {
  set({ learnedWords: [...st().learnedWords, prog('apple')], totalWordsLearned: 2 });
  set({ bookmarkedWords: [] });
  await wait(2500); // stats are debounced

  const r = await remote(a);
  expect(r.learned).toEqual(['apple', 'cutting']);
  expect(r.bookmarks).toEqual([]);
  expect(r.profile?.totalWordsLearned).toBe(2);
});

it('flushes pending stats and clears the device on logout', async () => {
  set({ currentStreak: 3, longestStreak: 3 });
  await logout();
  expect(st()).toMatchObject({ learnedWords: [], totalWordsLearned: 0, syncedUid: null });

  await signInWithEmailAndPassword(auth, emailA, 'secret123');
  expect((await remote(a)).profile?.currentStreak).toBe(3);
});

it('restores everything when logging back in', async () => {
  await sync.startSync(a);
  expect(st().learnedWords.map(w => w.wordId).sort()).toEqual(['apple', 'cutting']);
  expect(st()).toMatchObject({ totalWordsLearned: 2, currentStreak: 3, longestStreak: 3 });
});

it('keeps a newer local review and treats cloud bookmarks as authoritative', async () => {
  await logout();
  set({ ...blank(), syncedUid: a, learnedWords: [prog('apple', '2026-12-09T10:00:00.000Z', 2)], bookmarkedWords: [word('ghost')] });
  await signInWithEmailAndPassword(auth, emailA, 'secret123');
  await sync.startSync(a);

  expect(st().learnedWords.find(w => w.wordId === 'apple')?.timesReviewed).toBe(2);
  expect(st().bookmarkedWords).toEqual([]);
  expect((await getDoc(doc(db, 'users', a, 'learned', 'apple'))).data()?.timesReviewed).toBe(2);
});

it('keeps changes made offline that never reached the cloud', async () => {
  // Online: one bookmark reaches the cloud.
  set({ bookmarkedWords: [word('gone')] });
  await wait(500);
  expect((await remote(a)).bookmarks).toEqual(['gone-everyday']);
  expect(st().pendingSync.bookmarks).toEqual({});

  // "Offline, then the app is closed": the device has changes the cloud
  // never got, still marked pending.
  sync.stopSync();
  set({
    bookmarkedWords: [word('kept')],
    pendingSync: { bookmarks: { 'kept-everyday': 'add', 'gone-everyday': 'remove' }, profile: true },
    dailyGoal: 8,
    quizHistory: [...st().quizHistory, { date: '2026-12-10T10:00:00.000Z', score: 5, total: 5 }],
  });

  // Next launch: the pending changes win over the cloud copy, then upload.
  await sync.startSync(a);
  expect(st().bookmarkedWords.map(w => w.id)).toEqual(['kept-everyday']);
  expect(st().dailyGoal).toBe(8);
  expect(st().quizHistory.some(q => q.date === '2026-12-10T10:00:00.000Z')).toBe(true);
  expect(st().pendingSync).toEqual({ bookmarks: {}, profile: false });
  const r = await remote(a);
  expect(r.bookmarks).toEqual(['kept-everyday']);
  expect(r.profile?.dailyGoal).toBe(8);
  expect(r.profile?.quizHistory.some((q: { date: string }) => q.date === '2026-12-10T10:00:00.000Z')).toBe(true);
});

it("replaces, not merges, another account's data on the device", async () => {
  sync.stopSync();
  await signOut(auth);
  b = (await createUserWithEmailAndPassword(auth, emailB, 'secret123')).user.uid;
  await sync.startSync(b);

  expect(st()).toMatchObject({ learnedWords: [], totalWordsLearned: 0 });
  expect((await remote(b)).learned).toEqual([]);
});

it('deletes all cloud data for an account', async () => {
  await sync.deleteRemoteUserData(b);
  const r = await remote(b);
  expect(r.profile).toBeUndefined();
  expect(r.learned).toEqual([]);
  expect(r.bookmarks).toEqual([]);
});
