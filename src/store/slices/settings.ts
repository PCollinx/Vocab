import type { StoreSlice, SettingsActions } from "../types";
import { localDateKey } from "../../utils/date";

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
      if (notificationHistory.some((n) => n.id === item.id)) return;
      set({
        notificationHistory: [
          { ...item, receivedAt: new Date().toISOString() },
          ...notificationHistory,
        ].slice(0, 50),
      });
    },

    setDarkMode: (dark: boolean | null) => {
      set({ isDarkMode: dark });
    },
});
