import type { StoreSlice, ProgressActions } from "../types";
import { localDateKey, shiftDateKey } from "../../utils/date";

/** Onboarding and the daily streak. */
export const createProgressSlice: StoreSlice<ProgressActions> = (set, get) => ({
    loadUserData: async () => {
      get().checkAndUpdateStreak();
      get().fetchTodayWord();
    },

    setUserName: (name: string) => {
      set({ userName: name });
    },

    completeOnboarding: async () => {
      set({ hasCompletedOnboarding: true });
    },

    resetOnboarding: async () => {
      set({
        hasCompletedOnboarding: false,
        userName: null,
      });
    },

    // ========== Streak ==========
    updateStreak: () => {
      const today = localDateKey();
      const { lastActiveDate, currentStreak, longestStreak } = get();

      if (lastActiveDate === today) {
        return;
      }

      const yesterdayStr = shiftDateKey(-1);

      let newStreak = currentStreak;

      if (lastActiveDate === yesterdayStr) {
        newStreak = currentStreak + 1;
      } else if (lastActiveDate !== today) {
        newStreak = 1;
      }

      set({
        currentStreak: newStreak,
        longestStreak: Math.max(newStreak, longestStreak),
        lastActiveDate: today,
      });
    },

    checkAndUpdateStreak: () => {
      const { lastActiveDate } = get();

      if (!lastActiveDate) return;

      if (lastActiveDate < shiftDateKey(-1)) {
        set({ currentStreak: 0 });
      }
    },
});
