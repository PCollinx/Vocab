import type { StoreSlice, WordActions } from "../types";
import { Word, WordProgress } from "../../types";
import { getWords } from "../../services/dictionaryApi";
import { getRandomWords } from "../../data/wordList";
import { localDateKey } from "../../utils/date";
import { planDailyEntries } from "../../utils/wordPlan";

// Guards appendDailyWords against overlapping calls — it's triggered from two
// separate effects (all-learned, near-end-of-carousel) that can fire close
// together. Without this, multiple concurrent getWords() chains hit the
// dictionary API's host at once, which is exactly what causes Android/iOS to
// cancel in-flight fetch requests.
let isAppendingDailyWords = false;

/** The daily set, learning and saving. */
export const createWordSlice: StoreSlice<WordActions> = (set, get) => ({
    // ========== Daily Carousel ==========
    fetchDailyWords: async () => {
      const today = localDateKey();
      const { dailyWordsDate, dailyWords, dailyGoal, learnedWords, isLoadingDailyWords } = get();

      if (dailyWordsDate === today && dailyWords.length > 0) return;
      if (isLoadingDailyWords) return;

      set({ isLoadingDailyWords: true, dailyWordsError: false });
      try {
        // Same pick the reminders were written with (utils/wordPlan.ts), so
        // today's reminders name the words shown here.
        const goal = Math.max(1, dailyGoal);
        const fetched = await getWords(planDailyEntries(new Date(), goal, learnedWords));
        const words = fetched.slice(0, goal);
        if (words.length === 0) throw new Error('No words returned');
        set({ dailyWords: words, dailyWordsDate: today, currentWordIndex: 0, isLoadingDailyWords: false, dailyWordsError: false });
      } catch (error) {
        if (__DEV__) console.error('Error fetching daily words:', error);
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

});
