import { WordProgress } from '../types';
import { localDateKey } from './date';

const leastPractised = (a: WordProgress, b: WordProgress) =>
  a.timesReviewed - b.timesReviewed || a.lastReviewed.localeCompare(b.lastReviewed);

/**
 * Learned words to quiz on, least practised first (oldest breaks ties).
 * With `dayKey`, that day's words come first and the rest top them up.
 */
export function pickReviewWords(learned: WordProgress[], count: number, dayKey?: string): string[] {
  const sorted = [...learned].sort(leastPractised);
  const first = dayKey ? sorted.filter(w => localDateKey(new Date(w.lastReviewed)) === dayKey) : [];
  const ids = new Set([...first, ...sorted].map(w => w.wordId));
  return [...ids].slice(0, count);
}
