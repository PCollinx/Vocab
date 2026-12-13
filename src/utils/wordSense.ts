import { Word, WordMeaning } from '../types';

/**
 * The dictionary lists a word's meanings in no useful order: "happy" starts
 * with a noun ("a happy event") and "gentle" with "a person of high birth".
 * Pick the meaning people most likely mean: the one with the most
 * definitions, nudged towards adjectives and verbs, the usual parts of speech
 * for vocabulary words. Ties keep the dictionary's order.
 */
const NUDGE: Record<string, number> = { adjective: 1, verb: 1, adverb: 0.5 };

export function primaryMeaningIndex(meanings: WordMeaning[]): number {
  let best = 0;
  let bestScore = -Infinity;
  meanings.forEach((m, i) => {
    const score = m.definitions.length + (NUDGE[m.partOfSpeech] ?? 0);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

/**
 * The word with its headline sense (part of speech, definition, example)
 * taken from its primary meaning, which also moves to the front of the list.
 * Words without a meanings list are returned unchanged.
 */
export function withPrimarySense(word: Word): Word {
  const meanings = word.meanings;
  if (!meanings || meanings.length === 0) return word;
  const index = primaryMeaningIndex(meanings);
  const meaning = meanings[index];
  const first = meaning.definitions[0];
  if (!first) return word;
  const example = first.example ?? meaning.definitions.find(d => d.example)?.example;
  return {
    ...word,
    partOfSpeech: meaning.partOfSpeech,
    definition: first.definition,
    example,
    meanings: index === 0 ? meanings : [meaning, ...meanings.filter((_, i) => i !== index)],
  };
}
