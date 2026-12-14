import type { StoreSlice, WordActions, AppState } from "../types";
import { Word, WordProgress } from "../../types";
import { getWord, getWords, searchWords } from "../../services/dictionaryApi";
import { CURATED_WORDS, getWordForDate, getRandomWords } from "../../data/wordList";
import { localDateKey } from "../../utils/date";
import { scheduleWordReminders } from "../../services/notificationService";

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

/** Word of the day, the daily set, learning, saving and search. */
export const createWordSlice: StoreSlice<WordActions> = (set, get) => ({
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
});
