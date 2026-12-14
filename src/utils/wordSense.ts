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
 * Wiktionary marks some definitions with a "heading" label, which the
 * dictionary API passes through: "(heading) To incise…", "(heading, social)
 * To separate…". Drop that one label and keep any real ones.
 */
export function cleanDefinition(text: string): string {
  return text.replace(/^\(([^)]*)\)\s*/, (whole, inner: string) => {
    const labels = inner.split(',').map(l => l.trim()).filter(l => l && l.toLowerCase() !== 'heading');
    if (labels.length === inner.split(',').length) return whole;
    return labels.length ? `(${labels.join(', ')}) ` : '';
  });
}

function cleanMeaning(m: WordMeaning): WordMeaning {
  return { ...m, definitions: m.definitions.map(d => ({ ...d, definition: cleanDefinition(d.definition) })) };
}

/**
 * The word with its headline sense (part of speech, definition, example,
 * synonyms, antonyms) taken from its primary meaning, which also moves to
 * the front of the list. Synonyms and antonyms come from that meaning only:
 * the dictionary pools them across senses, which put "embankment" (a
 * railway cutting's opposite) next to the verb "cutting".
 * Words without a meanings list only get their definition cleaned.
 *
 * Pass `stored` for words from the bundled word pack: their headline sense
 * was chosen when the pack was built (with the word's category in mind) and
 * is already first, so it is kept rather than re-ranked.
 */
export function withPrimarySense(word: Word, stored = false): Word {
  const raw = word.meanings;
  if (!raw || raw.length === 0) {
    const definition = cleanDefinition(word.definition);
    return definition === word.definition ? word : { ...word, definition };
  }
  const meanings = raw.map(cleanMeaning);
  const index = stored ? 0 : primaryMeaningIndex(meanings);
  const meaning = meanings[index];
  const first = meaning.definitions[0];
  if (!first) return word;
  const example = first.example ?? meaning.definitions.find(d => d.example)?.example;
  return {
    ...word,
    partOfSpeech: meaning.partOfSpeech,
    definition: first.definition,
    example,
    synonyms: meaning.synonyms ?? [],
    antonyms: meaning.antonyms ?? [],
    meanings: index === 0 ? meanings : [meaning, ...meanings.filter((_, i) => i !== index)],
  };
}
