import { WordProgress } from '../types';
import { localDateKey } from './date';

/** Words learned (or last practised) per local day, keyed YYYY-MM-DD. */
export function countsByDay(learnedWords: WordProgress[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const w of learnedWords) {
    const key = localDateKey(new Date(w.lastReviewed));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/** Monday-first weekday index: Mon = 0 … Sun = 6. */
const mondayIndex = (date: Date) => (date.getDay() + 6) % 7;

/** The seven local day keys of the Monday-to-Sunday week containing `today`. */
export function currentWeekKeys(today: Date = new Date()): string[] {
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayIndex(today));
  return Array.from({ length: 7 }, (_, i) =>
    localDateKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)),
  );
}

/**
 * Cells for a Monday-first month calendar: `null` pads the days before the
 * 1st, then one entry per day of the month.
 */
export function monthCells(today: Date = new Date()): ({ key: string; day: number } | null)[] {
  const year = today.getFullYear();
  const month = today.getMonth();
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: ({ key: string; day: number } | null)[] = Array(mondayIndex(first)).fill(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ key: localDateKey(new Date(year, month, day)), day });
  }
  return cells;
}

export type DayStatus = 'goal' | 'some' | 'none' | 'future';

/** How a day went against the daily goal. */
export function dayStatus(key: string, todayKey: string, count: number, goal: number): DayStatus {
  if (key > todayKey) return 'future';
  if (count >= Math.max(1, goal)) return 'goal';
  return count > 0 ? 'some' : 'none';
}

/** The one-line status of today's goal, shared by Home and Progress. */
export function goalHeadline(count: number, goal: number): string {
  const remaining = goal - count;
  if (remaining > 0) return `${remaining} more ${remaining === 1 ? 'word' : 'words'} to hit today’s goal`;
  return count > goal ? `Goal smashed: ${count} words today` : 'Daily goal met!';
}

/** Days that met the goal; only keys starting with `prefix` (e.g. "2026-12") when given. */
export function goalDays(counts: Map<string, number>, goal: number, prefix = ''): number {
  let days = 0;
  for (const [key, count] of counts) {
    if (key.startsWith(prefix) && count >= Math.max(1, goal)) days++;
  }
  return days;
}

/** Learned words, newest first. */
export function recentlyLearned(learnedWords: WordProgress[], count: number): WordProgress[] {
  return [...learnedWords]
    .sort((a, b) => b.lastReviewed.localeCompare(a.lastReviewed))
    .slice(0, count);
}

/** "Today", "Yesterday", or a short date like "Dec 9" for a learned word. */
export function learnedDayLabel(iso: string, today: Date = new Date()): string {
  const key = localDateKey(new Date(iso));
  if (key === localDateKey(today)) return 'Today';
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (key === localDateKey(yesterday)) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
