import { useAppStore } from "../store/appStore";

/**
 * True while the word reminders are being rewritten. The rewriting itself
 * runs app-wide from src/store/reminderSync.ts.
 */
export function useReminderSync(): boolean {
  return useAppStore((s) => s.isSchedulingReminders);
}
