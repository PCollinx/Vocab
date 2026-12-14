/**
 * The bundled word pack: every word the app suggests, with its dictionary
 * entry, so daily words, quizzes and categories work offline.
 *
 * Built by scripts/buildWordPack.cjs from scripts/wordpack/words.txt; don't
 * edit the JSON by hand. Entries come from Wiktionary (CC BY-SA 3.0) through
 * dictionaryapi.dev.
 */
import type { DictionaryAPIResponse, WordCategory } from '../types';
import packIndex from './wordPack/index.json';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface WordEntry {
  word: string;
  category: WordCategory;
  difficulty: Difficulty;
}

interface CompactEntry {
  p: string;
  m: { s: string; d: [string, string?][]; y?: string[]; n?: string[] }[];
}

/** Every packed word, in the pack's fixed mixed order. */
export const PACK_WORDS: WordEntry[] = (packIndex.words as [string, string, string][]).map(
  ([word, category, difficulty]) => ({
    word,
    category: category as WordCategory,
    difficulty: difficulty as Difficulty,
  }),
);

const PACK_BY_WORD = new Map(PACK_WORDS.map((e) => [e.word, e]));

/** Whether the word ships in the pack (its stored headline sense is final). */
export const isPackWord = (word: string) => PACK_BY_WORD.has(word.toLowerCase());

// The entries are the bulk of the pack; load them on first use, not at startup.
let entries: Record<string, CompactEntry> | null = null;
const loadEntries = () => (entries ??= require('./wordPack/entries.json') as Record<string, CompactEntry>);

/** The packed word and its entry, shaped like a dictionary API response. */
export function getPackedEntry(word: string): { entry: WordEntry; api: DictionaryAPIResponse } | null {
  const key = word.toLowerCase();
  const entry = PACK_BY_WORD.get(key);
  const compact = entry && loadEntries()[key];
  if (!entry || !compact) return null;
  return {
    entry,
    api: {
      word: key,
      phonetic: compact.p || undefined,
      phonetics: [],
      meanings: compact.m.map((m) => ({
        partOfSpeech: m.s,
        definitions: m.d.map(([definition, example]) => ({ definition, example, synonyms: [], antonyms: [] })),
        synonyms: m.y ?? [],
        antonyms: m.n ?? [],
      })),
    },
  };
}
