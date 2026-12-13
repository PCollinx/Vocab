import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as firebaseUpdateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  updatePassword,
  deleteUser,
  revokeAccessToken,
} from 'firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { auth } from '../services/firebase';
import { getAppleCredential } from '../services/appleAuth';
import { Word, WordProgress, QuizSession, QuizScope } from "../types";
import { getWord, getWords, searchWords } from "../services/dictionaryApi";
import {
  CURATED_WORDS,
  getWordForDate,
  getRandomWords,
} from "../data/wordList";
import * as FileSystem from "expo-file-system/legacy";
import { generateQuizQuestions } from "../utils/quizGenerator";
import { pickReviewWords, pickSavedWords } from "../utils/reviewPicker";
import { localDateKey, shiftDateKey } from "../utils/date";
import { scheduleWordReminders, cancelAllNotifications } from "../services/notificationService";

function firebaseAuthError(code: string): string {
  switch (code) {
    case 'auth/email-already-in-use': return 'An account with this email already exists.';
    case 'auth/invalid-email': return 'Please enter a valid email address.';
    case 'auth/weak-password': return 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential': return 'Invalid email or password.';
    case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
    case 'auth/requires-recent-login': return 'Please log out and log back in to make this change.';
    case 'auth/account-exists-with-different-credential': return 'An account already exists with this email. Try a different sign-in method.';
    default: return 'Something went wrong. Please try again.';
  }
}

interface AppState {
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

  // Notification History
  notificationHistory: {
    id: string;
    word: string;
    definition: string;
    receivedAt: string;
  }[];

  // Theme
  isDarkMode: boolean | null; // null = follow the system setting

  // Auth
  isLoggedIn: boolean;
  isGuest: boolean;
  syncedUid: string | null; // account whose data is on this device (see userSync)
  userEmail: string | null;
  userAge: number | null;

  // Actions
  loadUserData: () => Promise<void>;
  setUserName: (name: string) => void;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;

  // Word of the Day
  fetchTodayWord: () => Promise<void>;
  markTodayWordComplete: () => void;

  // Daily Carousel actions
  fetchDailyWords: () => Promise<void>;
  refreshDailyWords: () => Promise<void>;
  appendDailyWords: () => Promise<void>;
  setCurrentWordIndex: (index: number) => void;

  // Word actions
  fetchWordDetails: (word: string) => Promise<Word | null>;
  fetchCategoryWords: (category: string, count?: number) => Promise<Word[]>;
  markWordLearned: (wordId: string) => void;
  toggleBookmark: (word: Word) => void;
  isWordBookmarked: (wordId: string) => boolean;

  // Search
  searchForWords: (query: string) => Promise<void>;
  clearSearch: () => void;

  // Quiz actions
  /** `only`: quiz on exactly these words (e.g. the ones just missed), topped up to 4. */
  startQuiz: (scope?: QuizScope, only?: Word[]) => Promise<QuizSession | null>;
  answerQuestion: (answer: string) => void;
  nextQuestion: () => void;
  endQuiz: () => void;

  // Streak actions
  updateStreak: () => void;
  checkAndUpdateStreak: () => void;

  // User Settings actions
  setUserAvatar: (avatar: string) => void;
  setDailyGoal: (goal: number) => void;
  markGoalCelebrated: () => void;
  setReminderEnabled: (enabled: boolean) => void;
  setReminderTime: (time: string) => void;
  setNotificationInterval: (hours: number) => void;

  // Notification History actions
  addNotificationToHistory: (item: { id: string; word: string; definition: string }) => void;

  // Theme actions
  setDarkMode: (dark: boolean | null) => void; // null = follow the system

  // Auth actions
  continueAsGuest: () => void;
  signup: (name: string, email: string, age: number, password: string) => Promise<{ success: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (updates: { name?: string; bio?: string; age?: number; newPassword?: string; currentPassword?: string }) => Promise<{ success: boolean; error?: string }>;
  deleteAccount: (password?: string) => Promise<{ success: boolean; error?: string }>;
}

const initialState = {
  userName: null,
  hasCompletedOnboarding: false,
  isLoading: true,
  currentStreak: 0,
  longestStreak: 0,
  totalWordsLearned: 0,
  lastActiveDate: null,
  todayWord: null,
  todayWordDate: null,
  todayWordCompleted: false,
  isLoadingTodayWord: false,
  dailyWords: [],
  dailyWordsDate: null,
  currentWordIndex: 0,
  isLoadingDailyWords: false,
  dailyWordsError: false,
  pendingNotification: null,
  fetchedWords: [],
  bookmarkedWords: [],
  learnedWords: [],
  currentQuiz: null,
  quizHistory: [],
  searchQuery: "",
  searchResults: [],
  isSearching: false,  userAvatar: null,
  userBio: 'Vocabulary enthusiast',
  dailyGoal: 5,
  goalCelebratedDate: null,
  reminderEnabled: false, // off until the person opts in (onboarding or Profile)
  reminderTime: '09:00',
  notificationInterval: 2,
  notificationHistory: [],
  isDarkMode: null,
  isLoggedIn: false,
  isGuest: false,
  syncedUid: null,
  userEmail: null,
  userAge: null,
};

// Everything that belongs to a person rather than the device. Cleared on
// logout once it's safely in the cloud, so the next person on this phone
// starts fresh.
const USER_DATA_RESET = {
  userName: null,
  userBio: 'Vocabulary enthusiast',
  userAge: null,
  userAvatar: null,
  userEmail: null,
  currentStreak: 0,
  longestStreak: 0,
  totalWordsLearned: 0,
  lastActiveDate: null,
  todayWordCompleted: false,
  bookmarkedWords: [],
  learnedWords: [],
  quizHistory: [],
  notificationHistory: [],
  currentQuiz: null,
  goalCelebratedDate: null,
  syncedUid: null,
};

export const PERSIST_VERSION = 2;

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
  return persisted;
}

// userSync imports this store, so load it lazily to avoid a require cycle.
const userSync = () => require('../services/userSync') as typeof import('../services/userSync');

// Guards appendDailyWords against overlapping calls — it's triggered from two
// separate effects (all-learned, near-end-of-carousel) that can fire close
// together. Without this, multiple concurrent getWords() chains hit the
// dictionary API's host at once, which is exactly what causes Android/iOS to
// cancel in-flight fetch requests.
let isAppendingDailyWords = false;

// Notification reminders bake specific words into DAILY-repeating triggers,
// so they go stale the moment the daily word set changes unless rescheduled
// with fresh content. Calling this right after a successful fetch/refresh —
// which happens on every app open — keeps reminders in sync with what's
// actually in the carousel without depending on the user visiting Settings.
function resyncNotificationsIfEnabled(get: () => AppState, words: Word[]) {
  const { reminderEnabled, reminderTime, notificationInterval } = get();
  if (reminderEnabled) {
    scheduleWordReminders(words, reminderTime, notificationInterval).catch(() => {});
  }
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialState,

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

      // ========== Word of the Day ==========
      fetchTodayWord: async () => {
        const today = localDateKey();
        const { todayWordDate, todayWord } = get();

        // Already have today's word
        if (todayWordDate === today && todayWord) {
          return;
        }

        set({ isLoadingTodayWord: true });

        try {
          // Get the word for today from our curated list
          const wordEntry = getWordForDate(new Date());
          const fetchedWord = await getWord(
            wordEntry.word,
            wordEntry.category,
            wordEntry.difficulty,
          );

          if (fetchedWord) {
            set({
              todayWord: fetchedWord,
              todayWordDate: today,
              todayWordCompleted: false,
              isLoadingTodayWord: false,
            });
          } else {
            // Fallback to a default word if API fails
            set({
              todayWord: {
                id: `fallback-${today}`,
                word: wordEntry.word,
                partOfSpeech: "noun",
                pronunciation: "",
                definition: "Definition is loading...",
                synonyms: [],
                antonyms: [],
                category: wordEntry.category,
                difficulty: wordEntry.difficulty,
              },
              todayWordDate: today,
              todayWordCompleted: false,
              isLoadingTodayWord: false,
            });
          }
        } catch (error) {
          if (__DEV__) console.error("Error fetching today word:", error);
          set({ isLoadingTodayWord: false });
        }
      },

      markTodayWordComplete: () => {
        const { todayWord } = get();
        set({ todayWordCompleted: true });
        if (todayWord) {
          get().markWordLearned(todayWord.word);
        }
      },

      // ========== Daily Carousel ==========
      fetchDailyWords: async () => {
        const today = localDateKey();
        const { dailyWordsDate, dailyWords, dailyGoal, learnedWords, isLoadingDailyWords } = get();

        if (dailyWordsDate === today && dailyWords.length > 0) return;
        if (isLoadingDailyWords) return;

        set({ isLoadingDailyWords: true, dailyWordsError: false });
        try {
          const goal = Math.max(1, dailyGoal);
          const todayEntry = getWordForDate(new Date());
          const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
          const recentlyLearned = learnedWords
            .filter(w => w.lastReviewed >= thirtyDaysAgo)
            .map(w => w.wordId);
          const exclude = [todayEntry.word, ...recentlyLearned];
          const extras = getRandomWords(goal + 5, exclude).slice(0, goal + 4);
          const fetched = await getWords([todayEntry, ...extras]);
          const words = fetched.slice(0, goal);
          if (words.length === 0) throw new Error('No words returned');
          set({ dailyWords: words, dailyWordsDate: today, currentWordIndex: 0, isLoadingDailyWords: false, dailyWordsError: false });
          resyncNotificationsIfEnabled(get, words);
        } catch (error) {
          if (__DEV__) console.error('Error fetching daily words:', error);
          set({ isLoadingDailyWords: false, dailyWordsError: true });
        }
      },

      refreshDailyWords: async () => {
        set({ isLoadingDailyWords: true, dailyWordsError: false });
        try {
          const { dailyGoal, learnedWords, dailyWords } = get();
          const goal = Math.max(1, dailyGoal);
          // Exclude words already seen today (in carousel) and all ever-learned words
          const exclude = [
            ...dailyWords.map(w => w.word),
            ...learnedWords.map(w => w.wordId),
          ];
          const candidates = getRandomWords(goal + 5, exclude).slice(0, goal + 4);
          const fetched = await getWords(
            candidates.map(e => ({ word: e.word, category: e.category, difficulty: e.difficulty }))
          );
          const words = fetched.slice(0, goal);
          if (words.length === 0) throw new Error('No words returned');
          const today = localDateKey();
          set({ dailyWords: words, dailyWordsDate: today, currentWordIndex: 0, isLoadingDailyWords: false, dailyWordsError: false });
          resyncNotificationsIfEnabled(get, words);
        } catch (error) {
          if (__DEV__) console.error('Error refreshing daily words:', error);
          set({ isLoadingDailyWords: false, dailyWordsError: true });
        }
      },

      appendDailyWords: async () => {
        if (isAppendingDailyWords || get().isLoadingDailyWords) return;
        isAppendingDailyWords = true;
        try {
          const { dailyWords, learnedWords } = get();
          const exclude = [
            ...dailyWords.map(w => w.word),
            ...learnedWords.map(w => w.wordId),
          ];
          const candidates = getRandomWords(15, exclude).slice(0, 14);
          if (candidates.length === 0) return;
          const fetched = await getWords(
            candidates.map(e => ({ word: e.word, category: e.category, difficulty: e.difficulty }))
          );
          const newWords = fetched.slice(0, 10);
          if (newWords.length > 0) {
            set({ dailyWords: [...get().dailyWords, ...newWords] });
          }
        } catch {
        } finally {
          isAppendingDailyWords = false;
        }
      },

      setCurrentWordIndex: (index: number) => {
        set({ currentWordIndex: index });
      },

      // ========== Word Actions ==========
      fetchWordDetails: async (word: string) => {
        try {
          const fetchedWord = await getWord(word);
          if (fetchedWord) {
            const { fetchedWords } = get();
            // Add to cache if not already there
            if (!fetchedWords.find((w) => w.word === fetchedWord.word)) {
              set({ fetchedWords: [...fetchedWords, fetchedWord] });
            }
          }
          return fetchedWord;
        } catch (error) {
          if (__DEV__) console.error("Error fetching word:", error);
          return null;
        }
      },

      fetchCategoryWords: async (category: string, count = 10) => {
        const categoryWords = CURATED_WORDS.filter(
          (w) => w.category === category,
        );
        const selected = categoryWords
          .sort(() => Math.random() - 0.5)
          .slice(0, count);

        const words = await getWords(selected);

        // Update cache
        const { fetchedWords } = get();
        const newWords = words.filter(
          (w) => !fetchedWords.find((fw) => fw.word === w.word),
        );
        if (newWords.length > 0) {
          set({ fetchedWords: [...fetchedWords, ...newWords] });
        }

        return words;
      },

      markWordLearned: (rawWordId: string) => {
        const wordId = rawWordId.toLowerCase();
        const { learnedWords, totalWordsLearned } = get();

        const existingIndex = learnedWords.findIndex(
          (w) => w.wordId === wordId,
        );

        if (existingIndex >= 0) {
          const updated = [...learnedWords];
          updated[existingIndex] = {
            ...updated[existingIndex],
            timesReviewed: updated[existingIndex].timesReviewed + 1,
            lastReviewed: new Date().toISOString(),
            masteryLevel: Math.min(updated[existingIndex].masteryLevel + 1, 5),
          };
          set({ learnedWords: updated });
        } else {
          const newProgress: WordProgress = {
            wordId,
            learned: true,
            masteryLevel: 1,
            lastReviewed: new Date().toISOString(),
            timesReviewed: 1,
            timesCorrect: 1,
          };
          set({
            learnedWords: [...learnedWords, newProgress],
            totalWordsLearned: totalWordsLearned + 1,
          });
        }

        get().updateStreak();
      },

      toggleBookmark: (word: Word) => {
        const { bookmarkedWords } = get();
        const isBookmarked = bookmarkedWords.some((w) => w.id === word.id);

        if (isBookmarked) {
          set({
            bookmarkedWords: bookmarkedWords.filter((w) => w.id !== word.id),
          });
        } else {
          set({
            bookmarkedWords: [
              ...bookmarkedWords,
              { ...word, isBookmarked: true },
            ],
          });
        }
      },

      isWordBookmarked: (wordId: string) => {
        return get().bookmarkedWords.some((w) => w.id === wordId);
      },

      // ========== Search ==========
      searchForWords: async (query: string) => {
        set({ searchQuery: query, isSearching: true });

        if (!query.trim()) {
          set({ searchResults: [], isSearching: false });
          return;
        }

        // Search local cache first
        const { fetchedWords, bookmarkedWords } = get();
        const localResults = searchWords(query, [
          ...fetchedWords,
          ...bookmarkedWords,
        ]);

        // Also try to fetch from API
        const apiWord = await getWord(query);

        let results = [...localResults];
        if (apiWord && !results.find((w) => w.word === apiWord.word)) {
          results = [apiWord, ...results];
        }

        set({ searchResults: results, isSearching: false });
      },

      clearSearch: () => {
        set({ searchQuery: "", searchResults: [], isSearching: false });
      },

      // ========== Quiz ==========
      startQuiz: async (scope: QuizScope = "review", only?: Word[]) => {
        let quizWords: Word[];
        let fromLearned: boolean;
        // Every question needs three wrong options, so fewer than four words
        // get topped up with new ones.
        const topUp = async (words: Word[]) => {
          if (words.length >= 4) return words;
          const extra = await getWords(getRandomWords(5 - words.length + 1));
          const have = new Set(words.map(w => w.word.toLowerCase()));
          return [...words, ...extra.filter(w => !have.has(w.word.toLowerCase()))].slice(0, 5);
        };
        if (only && only.length > 0) {
          quizWords = await topUp(only.slice(0, 5));
          fromLearned = scope !== "saved" && quizWords.length > 0;
        } else if (scope === "saved") {
          // Saved words are stored whole: the ones still to learn first, then
          // the rest; top up with new words if too few are saved to quiz on.
          quizWords = pickSavedWords(get().bookmarkedWords, get().learnedWords, 5);
          fromLearned = quizWords.length >= 4;
          quizWords = await topUp(quizWords);
        } else {
          // Quiz on learned words; fall back to new ones until there are enough.
          const ids = pickReviewWords(get().learnedWords, 5, scope === "today" ? localDateKey() : undefined);
          quizWords = ids.length >= 4 ? await getWords(ids.map(word => ({ word }))) : [];
          fromLearned = quizWords.length >= 4;
          if (!fromLearned) quizWords = await getWords(getRandomWords(5));
        }

        if (quizWords.length < 4) {
          if (__DEV__) console.error("Not enough words for quiz");
          return null;
        }

        const questions = generateQuizQuestions(quizWords.slice(0, 5));

        const session: QuizSession = {
          id: `quiz-${Date.now()}`,
          questions,
          currentIndex: 0,
          score: 0,
          totalQuestions: questions.length,
          startedAt: new Date().toISOString(),
          isComplete: false,
          fromLearned,
        };

        set({ currentQuiz: session });
        return session;
      },

      answerQuestion: (answer: string) => {
        const { currentQuiz } = get();
        if (!currentQuiz) return;

        const currentQuestion = currentQuiz.questions[currentQuiz.currentIndex];
        const isCorrect = answer === currentQuestion.correctAnswer;

        const updatedQuestions = [...currentQuiz.questions];
        updatedQuestions[currentQuiz.currentIndex] = {
          ...currentQuestion,
          userAnswer: answer,
          isCorrect,
        };

        set({
          currentQuiz: {
            ...currentQuiz,
            questions: updatedQuestions,
            score: isCorrect ? currentQuiz.score + 1 : currentQuiz.score,
          },
        });

        // Count the practice on learned words (lastReviewed stays the day it was learned).
        if (currentQuiz.fromLearned) {
          const id = currentQuestion.word.word.toLowerCase();
          set({
            learnedWords: get().learnedWords.map(w =>
              w.wordId === id
                ? { ...w, timesReviewed: w.timesReviewed + 1, timesCorrect: w.timesCorrect + (isCorrect ? 1 : 0) }
                : w,
            ),
          });
        }
      },

      nextQuestion: () => {
        const { currentQuiz } = get();
        if (!currentQuiz) return;

        const nextIndex = currentQuiz.currentIndex + 1;
        const isComplete = nextIndex >= currentQuiz.totalQuestions;

        if (isComplete) {
          const { quizHistory } = get();
          set({
            currentQuiz: {
              ...currentQuiz,
              currentIndex: nextIndex,
              isComplete: true,
              completedAt: new Date().toISOString(),
            },
            quizHistory: [
              ...quizHistory,
              {
                date: new Date().toISOString(),
                score: currentQuiz.score,
                total: currentQuiz.totalQuestions,
              },
            ],
          });

          // Update streak for completing quiz
          get().updateStreak();
        } else {
          set({
            currentQuiz: {
              ...currentQuiz,
              currentIndex: nextIndex,
            },
          });
        }
      },

      endQuiz: () => {
        set({ currentQuiz: null });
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

      continueAsGuest: () => {
        set({ isGuest: true });
      },

      signup: async (name, email, age, password) => {
        try {
          const credential = await createUserWithEmailAndPassword(auth, email, password);
          await firebaseUpdateProfile(credential.user, { displayName: name });
          set({ userName: name, userEmail: email, userAge: age, isLoggedIn: true });
          return { success: true };
        } catch (error: any) {
          return { success: false, error: firebaseAuthError(error.code) };
        }
      },

      login: async (email, password) => {
        try {
          await signInWithEmailAndPassword(auth, email, password);
          set({ isLoggedIn: true, userEmail: email });
          return { success: true };
        } catch (error: any) {
          return { success: false, error: firebaseAuthError(error.code) };
        }
      },

      logout: async () => {
        const sync = userSync();
        await sync.flushSync();
        sync.stopSync();
        await signOut(auth).catch(() => {});
        await cancelAllNotifications();
        const { userAvatar } = get();
        if (userAvatar) {
          FileSystem.deleteAsync(userAvatar, { idempotent: true }).catch(() => {});
        }
        set({ ...USER_DATA_RESET, isLoggedIn: false, isGuest: false });
      },

      updateProfile: async ({ name, bio, age, newPassword, currentPassword }) => {
        const user = auth.currentUser;
        if (!user) return { success: false, error: 'Not logged in.' };
        try {
          // Only a password change needs a fresh sign-in; name/bio/age don't.
          if (newPassword) {
            if (!user.email || !currentPassword) return { success: false, error: 'Enter your current password to change it.' };
            const credential = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, credential);
          }
          if (name !== undefined) {
            await firebaseUpdateProfile(user, { displayName: name });
          }
          if (newPassword) await updatePassword(user, newPassword);
          const updates: Partial<AppState> = {};
          if (name !== undefined) updates.userName = name;
          if (bio !== undefined) updates.userBio = bio;
          if (age !== undefined) updates.userAge = age;
          set(updates);
          return { success: true };
        } catch (error: any) {
          return { success: false, error: firebaseAuthError(error.code) };
        }
      },

      deleteAccount: async (password?: string) => {
        const user = auth.currentUser;
        if (!user) return { success: false, error: 'Not logged in.' };
        try {
          const provider = user.providerData[0]?.providerId;
          if (provider === 'apple.com') {
            const { credential, authorizationCode } = await getAppleCredential();
            await reauthenticateWithCredential(user, credential);
            if (authorizationCode) await revokeAccessToken(auth, authorizationCode);
          } else if (provider === 'google.com') {
            await GoogleSignin.hasPlayServices();
            await GoogleSignin.signIn();
            const { idToken } = await GoogleSignin.getTokens();
            if (!idToken) throw new Error('No ID token');
            const credential = GoogleAuthProvider.credential(idToken);
            await reauthenticateWithCredential(user, credential);
          } else {
            if (!user.email || !password) return { success: false, error: 'Password is required.' };
            const credential = EmailAuthProvider.credential(user.email, password);
            await reauthenticateWithCredential(user, credential);
          }
          await userSync().deleteRemoteUserData(user.uid);
          await deleteUser(user);
          await cancelAllNotifications();
          const { userAvatar } = get();
          if (userAvatar) {
            FileSystem.deleteAsync(userAvatar, { idempotent: true }).catch(() => {});
          }
          set({ ...initialState, isLoading: false, hasCompletedOnboarding: true });
          return { success: true };
        } catch (error: any) {
          return { success: false, error: firebaseAuthError(error.code) };
        }
      },
    }),
    {
      name: "wordwise-storage",
      storage: createJSONStorage(() => AsyncStorage),
      version: PERSIST_VERSION,
      migrate: migratePersistedState,
      onRehydrateStorage: () => (state) => {
        if (state) state.isLoading = false;
      },
      partialize: (state) => ({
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
        isDarkMode: state.isDarkMode,
        isLoggedIn: state.isLoggedIn,
        isGuest: state.isGuest,
        syncedUid: state.syncedUid,
        userEmail: state.userEmail,
        userAge: state.userAge,
      }),
    },
  ),
);
