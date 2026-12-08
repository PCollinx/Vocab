import fs from 'fs';
import path from 'path';
import {
  initializeTestEnvironment, assertSucceeds, assertFails, RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, setLogLevel } from 'firebase/firestore';

// Denied writes are the point of many tests here; keep their warnings out of the output.
setLogLevel('error');

let env: RulesTestEnvironment;
const ctx = () => ({
  user: env.authenticatedContext('u1').firestore(),
  other: env.authenticatedContext('u2').firestore(),
  anon: env.unauthenticatedContext().firestore(),
});

const word = (w: string, extra = {}) => ({
  id: `${w}-everyday`, word: w, partOfSpeech: 'noun', pronunciation: '/x/',
  definition: 'A real definition.', synonyms: ['a'], antonyms: [], meanings: [],
  category: 'everyday', difficulty: 'easy', dateAdded: new Date().toISOString(),
  isBookmarked: false, isLearned: false, cachedAt: serverTimestamp(), ...extra,
});
const profile = () => ({
  name: 'Ada', bio: 'hi', age: 30, currentStreak: 2, longestStreak: 5, totalWordsLearned: 3,
  lastActiveDate: '2026-12-08', dailyGoal: 5, quizHistory: [], updatedAt: serverTimestamp(),
});
const prog = { wordId: 'apple', learned: true, masteryLevel: 1, lastReviewed: new Date().toISOString(), timesReviewed: 1, timesCorrect: 1 };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-wordwise',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env.cleanup());

describe('words cache', () => {
  beforeAll(() => env.clearFirestore());

  it('anyone can read', () => assertSucceeds(getDoc(doc(ctx().anon, 'words/apple'))));
  it('signed-out users cannot create', () => assertFails(setDoc(doc(ctx().anon, 'words/apple'), word('apple'))));
  it('signed-in users can create a valid new word', () => assertSucceeds(setDoc(doc(ctx().user, 'words/apple'), word('apple'))));
  it('cannot overwrite an existing word', () => assertFails(setDoc(doc(ctx().user, 'words/apple'), word('apple', { definition: 'vandalised' }))));
  it('cannot update an existing word', () => assertFails(updateDoc(doc(ctx().user, 'words/apple'), { definition: 'vandalised' })));
  it('cannot delete', () => assertFails(deleteDoc(doc(ctx().user, 'words/apple'))));
  it('doc id must match the word', () => assertFails(setDoc(doc(ctx().user, 'words/pear'), word('banana'))));
  it('rejects unknown fields', () => assertFails(setDoc(doc(ctx().user, 'words/kiwi'), word('kiwi', { spam: 'x' }))));
  it('rejects an empty definition', () => assertFails(setDoc(doc(ctx().user, 'words/fig'), word('fig', { definition: '' }))));
  it('rejects a client-chosen cachedAt', () => assertFails(setDoc(doc(ctx().user, 'words/lime'), word('lime', { cachedAt: new Date(0) }))));
  it('rejects non-https audio', () => assertFails(setDoc(doc(ctx().user, 'words/plum'), word('plum', { audioUrl: 'javascript:alert(1)' }))));
  it('accepts https audio and an example', () =>
    assertSucceeds(setDoc(doc(ctx().user, 'words/date'), word('date', { audioUrl: 'https://x/a.mp3', example: 'An example.' }))));
  it('keeps other collections closed', () => assertFails(setDoc(doc(ctx().user, 'stuff/x'), { a: 1 })));
});

describe('user data', () => {
  beforeAll(() => env.clearFirestore());

  it('owner writes their profile', () => assertSucceeds(setDoc(doc(ctx().user, 'users/u1'), profile())));
  it('owner reads their profile', () => assertSucceeds(getDoc(doc(ctx().user, 'users/u1'))));
  it('other users cannot read it', () => assertFails(getDoc(doc(ctx().other, 'users/u1'))));
  it('other users cannot write it', () => assertFails(setDoc(doc(ctx().other, 'users/u1'), profile())));
  it('signed-out users cannot read it', () => assertFails(getDoc(doc(ctx().anon, 'users/u1'))));
  it('profile rejects unknown fields', () => assertFails(setDoc(doc(ctx().user, 'users/u1'), { ...profile(), isAdmin: true })));
  it('profile rejects oversized quiz history', () =>
    assertFails(setDoc(doc(ctx().user, 'users/u1'), { ...profile(), quizHistory: Array(51).fill({ date: 'x', score: 1, total: 1 }) })));
  it('owner writes a learned word', () => assertSucceeds(setDoc(doc(ctx().user, 'users/u1/learned/apple'), prog)));
  it('other users cannot write learned words', () => assertFails(setDoc(doc(ctx().other, 'users/u1/learned/apple'), prog)));
  it('learned rejects unknown fields', () =>
    assertFails(setDoc(doc(ctx().user, 'users/u1/learned/pear'), { ...prog, wordId: 'pear', hack: 1 })));
  it('owner writes a bookmark', () => assertSucceeds(setDoc(doc(ctx().user, 'users/u1/bookmarks/apple-everyday'), word('apple'))));
  it('owner deletes a bookmark', () => assertSucceeds(deleteDoc(doc(ctx().user, 'users/u1/bookmarks/apple-everyday'))));
  it('owner deletes a learned word', () => assertSucceeds(deleteDoc(doc(ctx().user, 'users/u1/learned/apple'))));
  it('owner deletes their profile', () => assertSucceeds(deleteDoc(doc(ctx().user, 'users/u1'))));
  it('unknown subcollections are closed', () => assertFails(setDoc(doc(ctx().user, 'users/u1/secrets/x'), { a: 1 })));
});
