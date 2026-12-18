import type { StoreSlice, SettingsActions } from "../types";
import { localDateKey } from "../../utils/date";
import { mergeHistory, passedReminders } from "../../utils/reminderHistory";

/** Goal, reminders, avatar, theme and the notification log. */
export const createSettingsSlice: StoreSlice<SettingsActions> = (set, get) => ({
    // ========== User Settings ==========
    setUserAvatar: (avatar: string) => {
      set({ userAvatar: avatar });
    },

    setDailyGoal: (goal: number) => {
      // Clamp goal between 1 and 10
      const clampedGoal = Math.max(1, Math.min(10, goal));
      set({ dailyGoal: clampedGoal });
    },

    markGoalCelebrated: () => {
      set({ goalCelebratedDate: localDateKey() });
    },

    setReminderEnabled: (enabled: boolean) => {
      set({ reminderEnabled: enabled });
    },

    setReminderTime: (time: string) => {
      set({ reminderTime: time });
    },

    setNotificationInterval: (hours: number) => {
      set({ notificationInterval: hours });
    },

    addNotificationToHistory: (item) => {
      const { notificationHistory } = get();
      const merged = mergeHistory(notificationHistory, [item]);
      if (merged !== notificationHistory) set({ notificationHistory: merged });
    },

    collectReminderHistory: () => {
      const { notificationHistory, scheduledReminders } = get();
      const merged = mergeHistory(notificationHistory, passedReminders(scheduledReminders, new Date()));
      if (merged !== notificationHistory) set({ notificationHistory: merged });
    },

    setSoundEnabled: (on: boolean) => {
      set({ soundEnabled: on });
    },

    setDarkMode: (dark: boolean | null) => {
      set({ isDarkMode: dark });
    },
});
