import type { AppState } from "./types";
import type { WordProgress } from "../types";

export const PERSIST_VERSION = 3;

/** Upgrades data saved by older app versions. Bump PERSIST_VERSION with each schema change. */
export function migratePersistedState(persisted: any, version: number) {
  if (!persisted) return persisted;
  // v0 stored isDarkMode as a plain boolean defaulting to false, so "false"
  // can't be told apart from "never chosen" — follow the system instead.
  if (version < 1 && persisted.isDarkMode === false) {
    persisted.isDarkMode = null;
  }
  if (version < 2) {
    delete persisted.weeklyActivity;
    if (Array.isArray(persisted.learnedWords)) {
      persisted.learnedWords = persisted.learnedWords.map((w: WordProgress) => ({
        ...w,
        wordId: w.wordId.toLowerCase(),
      }));
    }
  }
  if (version < 3 && Array.isArray(persisted.notificationHistory)) {
    // History items were { id, word, definition, receivedAt }.
    persisted.notificationHistory = persisted.notificationHistory.map(
      ({ receivedAt, ...item }: { receivedAt?: string; at?: string }) => ({ ...item, at: item.at ?? receivedAt }),
    );
  }
  return persisted;
}

/** What survives a restart. Loading flags, search and the quiz stay in memory. */
export function partializeState(state: AppState) {
  return {
    userName: state.userName,
    hasCompletedOnboarding: state.hasCompletedOnboarding,
    currentStreak: state.currentStreak,
    longestStreak: state.longestStreak,
    totalWordsLearned: state.totalWordsLearned,
    lastActiveDate: state.lastActiveDate,
    todayWord: state.todayWord,
    todayWordDate: state.todayWordDate,
    todayWordCompleted: state.todayWordCompleted,
    dailyWords: state.dailyWords,
    dailyWordsDate: state.dailyWordsDate,
    currentWordIndex: state.currentWordIndex,
    bookmarkedWords: state.bookmarkedWords,
    learnedWords: state.learnedWords,
    quizHistory: state.quizHistory,
    userAvatar: state.userAvatar,
    userBio: state.userBio,
    dailyGoal: state.dailyGoal,
    goalCelebratedDate: state.goalCelebratedDate,
    reminderEnabled: state.reminderEnabled,
    reminderTime: state.reminderTime,
    notificationInterval: state.notificationInterval,
    notificationHistory: state.notificationHistory,
    scheduledReminders: state.scheduledReminders,
    lastHandledReminderTap: state.lastHandledReminderTap,
    isDarkMode: state.isDarkMode,
    isLoggedIn: state.isLoggedIn,
    isGuest: state.isGuest,
    syncedUid: state.syncedUid,
    pendingSync: state.pendingSync,
    userEmail: state.userEmail,
    userAge: state.userAge,
  };
}
