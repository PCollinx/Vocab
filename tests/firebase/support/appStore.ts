// Just the slice of app state userSync reads and writes, without React Native.
import { createStore } from 'zustand/vanilla';

export const blank = () => ({
  userName: null as string | null,
  userBio: 'Vocabulary enthusiast',
  userAge: null as number | null,
  currentStreak: 0,
  longestStreak: 0,
  totalWordsLearned: 0,
  lastActiveDate: null as string | null,
  dailyGoal: 5,
  quizHistory: [] as { date: string; score: number; total: number }[],
  learnedWords: [] as any[],
  bookmarkedWords: [] as any[],
  syncedUid: null as string | null,
  pendingSync: { bookmarks: {} as Record<string, 'add' | 'remove'>, profile: false },
});

export const useAppStore = createStore<ReturnType<typeof blank>>()(() => blank());
