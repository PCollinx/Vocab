/**
 * Which words a day gets, and when their reminders go off.
 *
 * A day's words are a pure function of the date, the goal and what has been
 * learned, so reminders can be written days ahead and still name exactly the
 * words Home will show that day: Home picks them with the same function.
 */
import { CURATED_WORDS, getWordForDate } from '../data/wordList';
import type { WordEntry } from '../data/wordPack';
import type { Word, WordProgress } from '../types';
import { localDateKey } from './date';

/** Learned words stay out of the daily set for this many days. */
const RECENT_DAYS = 30;
/** At most this many reminders a day. */
export const REMINDERS_PER_DAY = 5;

/** A repeatable random sequence in [0, 1) for a given seed text. */
function seededRandom(seedText: string): () => number {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The words lined up for `date`, best first: the calendar's word of the day,
 * then extras drawn the same way every time for that date. A few spares come
 * after the first `goal` in case a lookup fails; take the first `goal` that
 * resolve.
 */
export function planDailyEntries(date: Date, goal: number, learned: WordProgress[]): WordEntry[] {
  const first = getWordForDate(date);
  const cutoff = new Date(date.getFullYear(), date.getMonth(), date.getDate() - RECENT_DAYS);
  const excluded = new Set([
    first.word.toLowerCase(),
    ...learned.filter((w) => new Date(w.lastReviewed) >= cutoff).map((w) => w.wordId.toLowerCase()),
  ]);
  const pool = CURATED_WORDS.filter((w) => !excluded.has(w.word.toLowerCase()));
  const random = seededRandom(localDateKey(date));
  const n = Math.min(Math.max(1, goal) + 3, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [first, ...pool.slice(0, n)];
}

/**
 * Reminder times for one day, "HH:MM": from `start`, every `intervalHours`,
 * at most `count` of them, and none past midnight.
 */
export function reminderTimes(start: string, intervalHours: number, count: number): string[] {
  const [sh, sm] = start.split(':').map(Number);
  const times: string[] = [];
  for (let i = 0; i < count; i++) {
    const total = sh * 60 + sm + i * intervalHours * 60;
    if (total >= 24 * 60) break;
    times.push(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
  }
  return times;
}

export interface ReminderDay {
  date: Date;
  /** The day's words in Home's order. */
  words: Word[];
}

export interface ReminderSlot {
  at: Date;
  word: Word;
  dateKey: string;
  /** The word's position in that day's list, for the tap handler. */
  slotIndex: number;
}

/**
 * One reminder per slot, each naming a word of its day that isn't learned.
 * Slots that have already passed are dropped, along with the words they
 * named, so a word learned today just leaves its own reminder out.
 */
export function buildReminderSlots(
  days: ReminderDay[],
  learnedIds: Set<string>,
  start: string,
  intervalHours: number,
  now: Date,
): ReminderSlot[] {
  const slots: ReminderSlot[] = [];
  for (const { date, words } of days) {
    const dateKey = localDateKey(date);
    const times = reminderTimes(start, intervalHours, Math.min(words.length, REMINDERS_PER_DAY)).map((t) => {
      const [h, m] = t.split(':').map(Number);
      return new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m);
    });
    const passed = times.filter((t) => t <= now).length;
    const open = words
      .map((word, slotIndex) => ({ word, slotIndex }))
      .filter(({ word, slotIndex }) => slotIndex >= passed && !learnedIds.has(word.word.toLowerCase()));
    times.slice(passed).forEach((at, i) => {
      if (open[i]) slots.push({ at, dateKey, ...open[i] });
    });
  }
  return slots;
}

/** Title and body of a word reminder: the word, then what it means. */
export function reminderText(word: Word): { title: string; body: string } {
  const name = word.word.charAt(0).toUpperCase() + word.word.slice(1);
  const title = word.partOfSpeech ? `${name} · ${word.partOfSpeech}` : name;
  let definition = word.definition.trim();
  if (definition.length > 140) definition = `${definition.slice(0, 137).trimEnd()}…`;
  definition = definition.charAt(0).toUpperCase() + definition.slice(1);
  if (!/[.!?…]$/.test(definition)) definition += '.';
  const example = word.example?.trim();
  const body = example && definition.length + example.length <= 200 ? `${definition}\n“${example}”` : definition;
  return { title, body };
}
