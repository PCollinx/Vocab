import { cleanRelated, isFamilyFriendly, withCleanRelated } from '../utils/wordFilter';
import { Word } from '../types';

describe('wordFilter', () => {
  it('blocks adult terms, including inside phrases', () => {
    expect(isFamilyFriendly('orgasmic')).toBe(false);
    expect(isFamilyFriendly('asskissing')).toBe(false);
    expect(isFamilyFriendly('Sexy beast')).toBe(false);
    expect(isFamilyFriendly('cheerful')).toBe(true);
  });

  it('does not block words that merely contain a blocked term', () => {
    expect(isFamilyFriendly('class')).toBe(true);
    expect(isFamilyFriendly('scrap')).toBe(true);
    expect(isFamilyFriendly('title')).toBe(true);
  });

  it('cleans and dedupes while keeping order', () => {
    expect(cleanRelated(['glad', 'orgasmic', 'joyful', 'glad'])).toEqual(['glad', 'joyful']);
    expect(cleanRelated(undefined)).toEqual([]);
  });

  it('cleans a word and its meanings', () => {
    const word = {
      id: 'happy', word: 'happy', phonetic: '', partOfSpeech: 'adjective',
      definition: '', example: '', difficulty: 'easy', category: 'everyday',
      synonyms: ['glad', 'orgasmic'], antonyms: ['sad'],
      meanings: [{ partOfSpeech: 'adjective', definitions: [], synonyms: ['horny'], antonyms: [] }],
    } as unknown as Word;
    const clean = withCleanRelated(word);
    expect(clean.synonyms).toEqual(['glad']);
    expect(clean.meanings?.[0].synonyms).toEqual([]);
  });
});
