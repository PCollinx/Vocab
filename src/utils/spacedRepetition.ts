/**
 * Spaced repetition (design pass 2026-12-18, option C): each learned word
 * sits on a step, and each step has a gap before the word comes back.
 *
 *   step:  0    1    2    3     4     5
 *   gap:   1    3    7    16    35    90 days
 *
 * A right answer on a due word moves it up a step; a miss sends it back to
 * step 0, so it comes back tomorrow. A right answer on a word that isn't due
 * yet (practice) leaves its schedule alone.
 *
 * Stored on WordProgress: the step in `masteryLevel`, the day it comes back
 * in `nextReview` (local "YYYY-MM-DD"). Both fields predate this feature and
 * the Firestore rules already allow them.
 */
import type { WordProgress } from '../types';
import { localDateKey, shiftDateKey } from './date';

export const REVIEW_GAPS = [1, 3, 7, 16, 35, 90];
export const TOP_STEP = REVIEW_GAPS.length - 1;
/** Most words due on one day; the rest wait for the next days. */
export const DAILY_REVIEW_CAP = 10;
/** Words learned before this feature come back spread over this many days. */
const SPREAD_DAYS = 14;

export type Strength = 'New' | 'Learning' | 'Strong' | 'Mastered';
export const STRENGTHS: Strength[] = ['New', 'Learning', 'Strong', 'Mastered'];

const keyToDate = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

function step(w: WordProgress) {
  return Math.min(Math.max(Math.round(w.masteryLevel) || 0, 0), TOP_STEP);
}

export function strengthOf(w: WordProgress): Strength {
  if (!w.nextReview) return 'New';
  const s = step(w);
  return s === 0 ? 'New' : s <= 2 ? 'Learning' : s < TOP_STEP ? 'Strong' : 'Mastered';
}

/** 1–4 bars for the strength meter. */
export function strengthBars(w: WordProgress) {
  return STRENGTHS.indexOf(strengthOf(w)) + 1;
}

export function isDue(w: WordProgress, today = localDateKey()) {
  return !!w.nextReview && w.nextReview <= today;
}

/** Whole days from `today` to the word's next review (negative when overdue). */
export function daysUntilReview(w: WordProgress, today = localDateKey()) {
  return w.nextReview ? daysBetween(today, w.nextReview) : 0;
}

/** Whole days from one date key to another. */
function daysBetween(from: string, to: string) {
  return Math.round((keyToDate(to).getTime() - keyToDate(from).getTime()) / 86_400_000);
}

/** "Today", "Tomorrow", "In 5 days". */
export function reviewLabel(w: WordProgress, today = localDateKey()) {
  const d = daysUntilReview(w, today);
  return d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`;
}

/** A newly learned word: step 0, back tomorrow. */
export function firstSchedule(today = keyToDate(localDateKey())): Pick<WordProgress, 'masteryLevel' | 'nextReview'> {
  return { masteryLevel: 0, nextReview: shiftDateKey(REVIEW_GAPS[0], today) };
}

/** The word after a quiz answer. Counts the review either way. */
export function afterAnswer(w: WordProgress, correct: boolean, today = localDateKey()): WordProgress {
  const counted = { ...w, timesReviewed: w.timesReviewed + 1, timesCorrect: w.timesCorrect + (correct ? 1 : 0) };
  const day = keyToDate(today);
  if (!correct) return { ...counted, masteryLevel: 0, nextReview: shiftDateKey(REVIEW_GAPS[0], day) };
  if (!isDue(w, today) && w.nextReview) return counted; // practice ahead of time
  const next = w.nextReview ? Math.min(step(w) + 1, TOP_STEP) : 1;
  return { ...counted, masteryLevel: next, nextReview: shiftDateKey(REVIEW_GAPS[next], day) };
}

const mostOverdueFirst = (a: WordProgress, b: WordProgress) =>
  (a.nextReview ?? '').localeCompare(b.nextReview ?? '') || step(a) - step(b) || a.wordId.localeCompare(b.wordId);

/** Words due today, most overdue first. */
export function dueWords(learned: WordProgress[], today = localDateKey()) {
  return learned.filter((w) => isDue(w, today)).sort(mostOverdueFirst);
}

/** Words that come back soonest (due ones first). */
export function fadingSoonest(learned: WordProgress[], count: number) {
  return learned.filter((w) => w.nextReview).sort(mostOverdueFirst).slice(0, count);
}

/** How many words are at each strength. */
export function strengthCounts(learned: WordProgress[]): Record<Strength, number> {
  const counts: Record<Strength, number> = { New: 0, Learning: 0, Strong: 0, Mastered: 0 };
  for (const w of learned) counts[strengthOf(w)]++;
  return counts;
}

/** The next day after today with reviews, and how many. */
export function nextReviewDay(learned: WordProgress[], today = localDateKey()) {
  const future = learned.map((w) => w.nextReview).filter((d): d is string => !!d && d > today).sort();
  if (future.length === 0) return null;
  const day = future[0];
  return { day, count: future.filter((d) => d === day).length, inDays: daysBetween(today, day) };
}

/**
 * Keeps the schedule tidy. Returns the same array when nothing changes.
 * - Words with no schedule (learned before this feature, or on an old app
 *   version) get one, oldest first, spread over the next two weeks.
 * - No day starts with more than DAILY_REVIEW_CAP due words: the least
 *   overdue of the rest move to tomorrow (and are capped again then).
 */
export function planReviews(learned: WordProgress[], today = localDateKey()): WordProgress[] {
  const day = keyToDate(today);
  const unscheduled = learned
    .filter((w) => !w.nextReview)
    .sort((a, b) => a.lastReviewed.localeCompare(b.lastReviewed) || a.wordId.localeCompare(b.wordId));
  const due = dueWords(learned, today);
  if (unscheduled.length === 0 && due.length <= DAILY_REVIEW_CAP) return learned;

  const changed = new Map<string, WordProgress>();
  const perDay = Math.max(1, Math.ceil(unscheduled.length / SPREAD_DAYS));
  unscheduled.forEach((w, i) => {
    changed.set(w.wordId, { ...w, masteryLevel: 0, nextReview: shiftDateKey(1 + Math.floor(i / perDay), day) });
  });
  const tomorrow = shiftDateKey(1, day);
  due.slice(DAILY_REVIEW_CAP).forEach((w) => changed.set(w.wordId, { ...w, nextReview: tomorrow }));

  return learned.map((w) => changed.get(w.wordId) ?? w);
}

/**
 * Of two copies of a learned word (this device and the cloud), the one with
 * more answers behind it (timesReviewed only grows); then the later learned
 * date; then the one that has a review schedule.
 */
export function newerProgress(a: WordProgress, b: WordProgress): WordProgress {
  if (a.timesReviewed !== b.timesReviewed) return a.timesReviewed > b.timesReviewed ? a : b;
  const la = a.lastReviewed ?? '';
  const lb = b.lastReviewed ?? '';
  if (la !== lb) return la > lb ? a : b;
  return !a.nextReview && b.nextReview ? b : a;
}
