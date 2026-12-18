import { Word, WordProgress } from '../types';
import { localDateKey } from './date';
import { dueWords } from './spacedRepetition';

const leastPractised = (a: WordProgress, b: WordProgress) =>
  a.timesReviewed - b.timesReviewed || a.lastReviewed.localeCompare(b.lastReviewed);

/**
 * Learned words to quiz on. Words due for review come first, most overdue
 * first; least practised words (oldest breaks ties) top them up.
 * With `dayKey`, that day's learned words come first instead.
 */
export function pickReviewWords(learned: WordProgress[], count: number, dayKey?: string): string[] {
  const sorted = [...learned].sort(leastPractised);
  const first = dayKey ? sorted.filter(w => localDateKey(new Date(w.lastReviewed)) === dayKey) : dueWords(learned);
  const ids = new Set([...first, ...sorted].map(w => w.wordId));
  return [...ids].slice(0, count);
}

/**
 * Up to `count` saved words for a quiz: those not yet learned first (in the
 * order they were saved), then learned ones, least practised first.
 */
export function pickSavedWords(saved: Word[], learned: WordProgress[], count: number): Word[] {
  const progress = new Map(learned.map(w => [w.wordId.toLowerCase(), w]));
  const toLearn = saved.filter(w => !progress.has(w.word.toLowerCase()));
  const known = saved
    .filter(w => progress.has(w.word.toLowerCase()))
    .sort((a, b) => leastPractised(progress.get(a.word.toLowerCase())!, progress.get(b.word.toLowerCase())!));
  return [...toLearn, ...known].slice(0, count);
}
