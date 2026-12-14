/**
 * Curated word list: every word the app suggests (daily words, quizzes,
 * categories, word of the day). It is the bundled word pack's index, so each
 * of these words also has a full offline entry; see ./wordPack.ts.
 * To add or move words, edit scripts/wordpack/words.txt and rebuild the pack.
 */

import { WordCategory } from '../types';
import { PACK_WORDS, WordEntry } from './wordPack';

export type { WordEntry } from './wordPack';

export const CURATED_WORDS: WordEntry[] = PACK_WORDS;

// ─── Helper functions ────────────────────────────────────────────────────────

export function getWordsByCategory(category: WordCategory): WordEntry[] {
  return CURATED_WORDS.filter(w => w.category === category);
}

export function getWordsByDifficulty(difficulty: 'easy' | 'medium' | 'hard'): WordEntry[] {
  return CURATED_WORDS.filter(w => w.difficulty === difficulty);
}

export function getRandomWords(count: number, excludeWords: string[] = []): WordEntry[] {
  const excluded = new Set(excludeWords.map(w => w.toLowerCase()));
  const available = CURATED_WORDS.filter(w => !excluded.has(w.word.toLowerCase()));
  // Partial Fisher-Yates: only the first `count` picks need shuffling.
  const pool = [...available];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/**
 * Deterministic word for a given (local) date. Counts whole days since 1970,
 * so it walks the full list instead of repeating after a year.
 */
export function getWordForDate(date: Date): WordEntry {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return CURATED_WORDS[day % CURATED_WORDS.length];
}

export const CATEGORY_INFO: Record<WordCategory, { name: string; icon: string; color: string }> = {
  business:   { name: 'Business',   icon: 'briefcase',     color: '#378ADD' },
  science:    { name: 'Science',    icon: 'flask',         color: '#639922' },
  literature: { name: 'Literature', icon: 'book',          color: '#D85A30' },
  technology: { name: 'Technology', icon: 'laptop',        color: '#EF9F27' },
  arts:       { name: 'Arts',       icon: 'color-palette', color: '#9B59B6' },
  history:    { name: 'History',    icon: 'time',          color: '#34495E' },
  everyday:   { name: 'Everyday',   icon: 'chatbubbles',   color: '#378ADD' },
  academic:   { name: 'Academic',   icon: 'school',        color: '#2ECC71' },
};
