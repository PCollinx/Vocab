import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAppStore } from "../store/appStore";
import { cancelAllNotifications, scheduleWordReminders } from "../services/notificationService";

/**
 * Keeps scheduled word reminders in step with the reminder settings: turning
 * reminders off cancels them, and changing the time, the interval, the goal
 * or the day's words reschedules them. Returns true while scheduling.
 *
 * Keyed on dailyWordsDate rather than dailyWords: the set is usually the same
 * size day to day and grows when more words are appended, and neither should
 * trigger a reschedule. The store also resyncs reminders right after fetching
 * the day's words; this covers a settings change without new words.
 */
export function useReminderSync(): boolean {
  const { dailyWords, dailyWordsDate, dailyGoal, reminderEnabled, reminderTime, notificationInterval } = useAppStore(
    useShallow((s) => ({
      dailyWords: s.dailyWords,
      dailyWordsDate: s.dailyWordsDate,
      dailyGoal: s.dailyGoal,
      reminderEnabled: s.reminderEnabled,
      reminderTime: s.reminderTime,
      notificationInterval: s.notificationInterval,
    })),
  );

  const wordsRef = useRef(dailyWords);
  useEffect(() => {
    wordsRef.current = dailyWords;
  }, [dailyWords]);

  const key = [reminderEnabled, reminderTime, notificationInterval, dailyGoal, dailyWordsDate].join("|");
  const [doneKey, setDoneKey] = useState<string | null>(null);

  useEffect(() => {
    if (!reminderEnabled) {
      cancelAllNotifications();
      return;
    }
    const words = wordsRef.current;
    if (words.length === 0) return;
    let live = true;
    scheduleWordReminders(words, reminderTime, notificationInterval)
      .catch((error) => {
        if (__DEV__) console.error("Error scheduling notifications:", error);
      })
      .finally(() => {
        if (live) setDoneKey(key);
      });
    return () => {
      live = false;
    };
  }, [key, reminderEnabled, reminderTime, notificationInterval]);

  return reminderEnabled && dailyWords.length > 0 && doneKey !== key;
}
