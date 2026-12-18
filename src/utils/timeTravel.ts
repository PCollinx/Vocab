/**
 * Test aid: make it look as if `days` days have passed, by moving every
 * stored date back that far. The app only compares stored dates with
 * "today", so this is the same as the clock moving forward, without touching
 * the device clock (which simulators can't change anyway).
 *
 * Used by the dev-only route app/dev/time-travel.tsx for end-to-end tests of
 * streaks and day changes. Pure: returns only the fields it changes.
 */
import type { AppData } from "../store/types";
import { shiftDateKey } from "./date";
import { reminderId } from "./reminderHistory";

type Dated = Pick<
  AppData,
  | "lastActiveDate"
  | "dailyWordsDate"
  | "goalCelebratedDate"
  | "learnedWords"
  | "quizHistory"
  | "notificationHistory"
  | "scheduledReminders"
>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-12-14" moved back `days` days, in local time. */
function shiftKey(key: string | null, days: number): string | null {
  if (!key) return key;
  const [y, m, d] = key.split("-").map(Number);
  return shiftDateKey(-days, new Date(y, m - 1, d));
}

/** An ISO timestamp moved back `days` days. */
function shiftIso(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() - days * DAY_MS).toISOString();
}

export function shiftStoredDates(state: Dated, days: number): Dated {
  return {
    lastActiveDate: shiftKey(state.lastActiveDate, days),
    dailyWordsDate: shiftKey(state.dailyWordsDate, days),
    goalCelebratedDate: shiftKey(state.goalCelebratedDate, days),
    learnedWords: state.learnedWords.map((w) => ({
      ...w,
      lastReviewed: shiftIso(w.lastReviewed, days),
      ...(w.nextReview && { nextReview: shiftKey(w.nextReview, days)! }),
    })),
    quizHistory: state.quizHistory.map((q) => ({ ...q, date: shiftIso(q.date, days) })),
    notificationHistory: state.notificationHistory.map((n) => {
      const at = shiftIso(n.at, days);
      return { ...n, at, id: reminderId(new Date(at)) };
    }),
    // Moved back too, so reminders "go off" during the skipped days.
    scheduledReminders: state.scheduledReminders.map((r) => ({ ...r, at: shiftIso(r.at, days) })),
  };
}
