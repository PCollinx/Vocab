import type { StateCreator } from "zustand";
import type { Word, WordProgress, QuizSession, QuizScope } from "../types";
import type { ReminderLogItem, ScheduledReminder } from "../utils/reminderHistory";

/** Everything the store holds. Action signatures live in the slice interfaces below. */
export interface AppData {
  // User data
  userName: string | null;
  hasCompletedOnboarding: boolean;
  isLoading: boolean;

  // Streak & Progress
  currentStreak: number;
  longestStreak: number;
  totalWordsLearned: number;
  lastActiveDate: string | null;

  // Word of the Day
  todayWord: Word | null;
  todayWordDate: string | null;
  todayWordCompleted: boolean;
  isLoadingTodayWord: boolean;

  // Daily Carousel
  dailyWords: Word[];
  dailyWordsDate: string | null;
  currentWordIndex: number;
  isLoadingDailyWords: boolean;
  dailyWordsError: boolean;
  pendingNotification: { word: string; slotIndex: number | null; dateKey: string | null } | null;

  // Word Library
  fetchedWords: Word[];
  bookmarkedWords: Word[];
  learnedWords: WordProgress[];

  // Quiz
  currentQuiz: QuizSession | null;
  quizHistory: { date: string; score: number; total: number }[];

  // Search
  searchQuery: string;
  searchResults: Word[];
  isSearching: boolean;

  // User Settings
  userAvatar: string | null;
  userBio: string;
  dailyGoal: number;
  /** Local day key of the last daily-goal celebration, so it shows once a day. */
  goalCelebratedDate: string | null;
  reminderEnabled: boolean;
  reminderTime: string;
  notificationInterval: number; // hours between each notification (1, 2, 3, or 4)
  /** True while reminders are being rewritten (not saved). */
  isSchedulingReminders: boolean;

  // Reminder history: every reminder that went off, newest first.
  notificationHistory: ReminderLogItem[];
  /** The reminders written at the last sync, to log them once they go off. */
  scheduledReminders: ScheduledReminder[];
  /** The last reminder tap acted on, so a cold start doesn't act on it twice. */
  lastHandledReminderTap: string | null;

  // Theme
  isDarkMode: boolean | null; // null = follow the system setting

  // Auth
  isLoggedIn: boolean;
  isGuest: boolean;
  syncedUid: string | null; // account whose data is on this device (see userSync)
  /**
   * Changes the cloud hasn't confirmed yet (see userSync). Persisted, so a
   * change made offline survives the app being closed before it uploads.
   */
  pendingSync: PendingSync;
  userEmail: string | null;
  userAge: number | null;
}

export interface PendingSync {
  /** Bookmark id → the change still to reach the cloud. */
  bookmarks: Record<string, "add" | "remove">;
  /** Profile fields (name, bio, goal, quiz history…) changed since the last upload. */
  profile: boolean;
}

export interface ProgressActions {
  loadUserData: () => Promise<void>;
  setUserName: (name: string) => void;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  updateStreak: () => void;
  checkAndUpdateStreak: () => void;
}

export interface WordActions {
  // Word of the Day
  fetchTodayWord: () => Promise<void>;
  markTodayWordComplete: () => void;

  // Daily Carousel
  fetchDailyWords: () => Promise<void>;
  refreshDailyWords: () => Promise<void>;
  appendDailyWords: () => Promise<void>;
  setCurrentWordIndex: (index: number) => void;

  // Words
  fetchWordDetails: (word: string) => Promise<Word | null>;
  fetchCategoryWords: (category: string, count?: number) => Promise<Word[]>;
  markWordLearned: (wordId: string) => void;
  toggleBookmark: (word: Word) => void;
  isWordBookmarked: (wordId: string) => boolean;

  // Search
  searchForWords: (query: string) => Promise<void>;
  clearSearch: () => void;
}

export interface QuizActions {
  /** `only`: quiz on exactly these words (e.g. the ones just missed), topped up to 4. */
  startQuiz: (scope?: QuizScope, only?: Word[]) => Promise<QuizSession | null>;
  answerQuestion: (answer: string) => void;
  nextQuestion: () => void;
  endQuiz: () => void;
}

export interface SettingsActions {
  setUserAvatar: (avatar: string) => void;
  setDailyGoal: (goal: number) => void;
  markGoalCelebrated: () => void;
  setReminderEnabled: (enabled: boolean) => void;
  setReminderTime: (time: string) => void;
  setNotificationInterval: (hours: number) => void;
  addNotificationToHistory: (item: ReminderLogItem) => void;
  /** Logs the scheduled reminders that have gone off since the last look. */
  collectReminderHistory: () => void;
  setDarkMode: (dark: boolean | null) => void; // null = follow the system
}

export interface AccountActions {
  continueAsGuest: () => void;
  signup: (name: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updates: { name?: string; bio?: string; age?: number; newPassword?: string; currentPassword?: string }) => Promise<{ success: boolean; error?: string }>;
  deleteAccount: (password?: string) => Promise<{ success: boolean; error?: string }>;
}

export type AppState = AppData & ProgressActions & WordActions & QuizActions & SettingsActions & AccountActions;

/** One slice of the store: sees the whole state, returns its own actions. */
export type StoreSlice<T> = StateCreator<AppState, [["zustand/persist", unknown]], [], T>;
