import type { StoreSlice, QuizActions } from "../types";
import { Word, QuizSession, QuizScope } from "../../types";
import { getWords } from "../../services/dictionaryApi";
import { getRandomWords } from "../../data/wordList";
import { generateQuizQuestions } from "../../utils/quizGenerator";
import { pickReviewWords, pickSavedWords } from "../../utils/reviewPicker";
import { localDateKey } from "../../utils/date";
import { wordsToLearn } from "../../utils/reminderHistory";

export const createQuizSlice: StoreSlice<QuizActions> = (set, get) => ({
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
      } else if (scope === "reminders") {
        // Words from reminders that haven't been learned yet, newest first.
        const learned = new Set(get().learnedWords.map(w => w.wordId.toLowerCase()));
        const names = wordsToLearn(get().notificationHistory, learned).slice(0, 5);
        quizWords = await getWords(names.map(word => ({ word })));
        fromLearned = quizWords.length >= 4;
        quizWords = await topUp(quizWords);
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
});
