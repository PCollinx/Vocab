import { Word } from '../types';

/**
 * Related words come straight from the open dictionary, which lists adult and
 * vulgar terms as synonyms of everyday words (e.g. "happy" → "orgasmic").
 * Keep those out of the app so it suits a general-audience store rating.
 * Matched against each word of a phrase, so "orgasmic joy" is caught too.
 */
const BLOCKED = new Set([
  'arse', 'arsehole', 'ass', 'asshole', 'asskisser', 'asskissing', 'bastard', 'bitch', 'bitchy', 'bollocks',
  'boner', 'boob', 'boobs', 'bugger', 'bullshit', 'clit', 'cock',
  'crap', 'cum', 'cunt', 'damn', 'dick', 'dildo', 'erotic', 'fag',
  'faggot', 'fap', 'fart', 'fellatio', 'fuck', 'fucked', 'fucking', 'goddamn', 'horny',
  'jizz', 'kinky', 'kisser', 'masturbate', 'masturbation', 'milf', 'nigga', 'niggardly', 'nigger', 'niggly',
  'nympho', 'orgasm', 'orgasmic', 'orgy', 'penis', 'piss', 'pissed', 'porn',
  'porno', 'pornographic', 'presstitution', 'prick', 'pussy', 'randy', 'retard',
  'retarded', 'semen', 'sex', 'sexual', 'sexy', 'shag', 'shit',
  'shitty', 'slut', 'slutty', 'spastic', 'spunk', 'tit', 'tits', 'titty',
  'tranny', 'twat', 'vagina', 'wank', 'wanker', 'whore',
]);

export function isFamilyFriendly(term: string): boolean {
  return !term
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((part) => BLOCKED.has(part));
}

/** Drops blocked terms and duplicates, keeping the dictionary's order. */
export function cleanRelated(terms: string[] = []): string[] {
  return [...new Set(terms)].filter(isFamilyFriendly);
}

/** A copy of the word with its synonym and antonym lists cleaned. */
export function withCleanRelated<T extends Word>(word: T): T {
  return {
    ...word,
    synonyms: cleanRelated(word.synonyms),
    antonyms: cleanRelated(word.antonyms),
    meanings: word.meanings?.map((m) => ({
      ...m,
      synonyms: cleanRelated(m.synonyms),
      antonyms: cleanRelated(m.antonyms),
    })),
  };
}
