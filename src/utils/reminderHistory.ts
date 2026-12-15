/**
 * The reminder history behind Home's bell.
 *
 * Reminders are scheduled from a known plan (store/reminderSync.ts), so the
 * app logs every one that has gone off from that schedule, not only the ones
 * someone tapped. Each scheduled reminder repeats weekly until rewritten.
 */
import { localDateKey } from './date';

/** One scheduled reminder, as written at the last sync. Saved. */
export interface ScheduledReminder {
  /** First time it goes off (ISO); it then repeats weekly. */
  at: string;
  word: string;
  definition: string;
  partOfSpeech?: string;
}

/** One reminder that went off. */
export interface ReminderLogItem {
  /** Day and time it went off, e.g. "2026-12-15 13:00"; unique per reminder. */
  id: string;
  word: string;
  definition: string;
  partOfSpeech?: string;
  /** When it went off (ISO). */
  at: string;
}

/** How many weekly repeats of an unrewritten schedule to log at most. */
const MAX_WEEKS = 8;
/** How many past reminders to keep. */
export const HISTORY_LIMIT = 100;

const pad = (n: number) => String(n).padStart(2, '0');

/** The id of the reminder that goes off at `at`: its local day and time. */
export function reminderId(at: Date): string {
  return `${localDateKey(at)} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** `at` moved by whole weeks, keeping its local time across clock changes. */
function plusWeeks(at: Date, weeks: number): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + 7 * weeks, at.getHours(), at.getMinutes());
}

/** Every reminder in the schedule that has gone off by `now`, weekly repeats included. */
export function passedReminders(scheduled: ScheduledReminder[], now: Date): ReminderLogItem[] {
  const items: ReminderLogItem[] = [];
  for (const s of scheduled) {
    const first = new Date(s.at);
    for (let k = 0; k < MAX_WEEKS; k++) {
      const at = plusWeeks(first, k);
      if (at > now) break;
      items.push({ id: reminderId(at), word: s.word, definition: s.definition, partOfSpeech: s.partOfSpeech, at: at.toISOString() });
    }
  }
  return items;
}

/** The log with `items` added: no duplicates, newest first, trimmed. */
export function mergeHistory(history: ReminderLogItem[], items: ReminderLogItem[]): ReminderLogItem[] {
  if (items.length === 0) return history;
  const byId = new Map(history.map((h) => [h.id, h]));
  for (const item of items) if (!byId.has(item.id)) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, HISTORY_LIMIT);
}

/** When the next reminder goes off, or null if none is scheduled. */
export function nextReminderAt(scheduled: ScheduledReminder[], now: Date): Date | null {
  let next: Date | null = null;
  for (const s of scheduled) {
    const first = new Date(s.at);
    const weeks = first > now ? 0 : Math.floor((now.getTime() - first.getTime()) / (7 * 86400000)) + 1;
    let at = plusWeeks(first, weeks);
    if (at <= now) at = plusWeeks(at, 1);
    if (!next || at < next) next = at;
  }
  return next;
}

/** The log grouped by the day each reminder went off, newest day first. */
export function groupByDay(history: ReminderLogItem[]): { dateKey: string; items: ReminderLogItem[] }[] {
  const groups: { dateKey: string; items: ReminderLogItem[] }[] = [];
  for (const item of history) {
    const dateKey = localDateKey(new Date(item.at));
    const last = groups[groups.length - 1];
    if (last && last.dateKey === dateKey) last.items.push(item);
    else groups.push({ dateKey, items: [item] });
  }
  return groups;
}

/** Reminded words not learned yet, newest first, each once. */
export function wordsToLearn(history: ReminderLogItem[], learnedIds: Set<string>): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const item of history) {
    const key = item.word.toLowerCase();
    if (seen.has(key) || learnedIds.has(key)) continue;
    seen.add(key);
    words.push(item.word);
  }
  return words;
}
