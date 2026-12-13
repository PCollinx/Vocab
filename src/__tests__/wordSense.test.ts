import { primaryMeaningIndex, withPrimarySense } from '../utils/wordSense';
import { Word, WordMeaning } from '../types';

const meaning = (partOfSpeech: string, defs: string[], example?: string): WordMeaning => ({
  partOfSpeech,
  definitions: defs.map((definition, i) => ({ definition, example: i === 0 ? example : undefined })),
  synonyms: [],
  antonyms: [],
});

describe('primary sense', () => {
  const happy = [
    meaning('noun', ['A happy event, thing, person, etc.']),
    meaning('adjective', ['Feeling or showing pleasure.', 'Fortunate.', 'Content.'], 'She was happy to help.'),
  ];

  it('prefers the meaning with the most definitions', () => {
    expect(primaryMeaningIndex(happy)).toBe(1);
  });

  it('breaks ties towards adjectives and verbs', () => {
    const gentle = [meaning('noun', ['A person of high birth.', 'A maggot.']), meaning('verb', ['To become gentle', 'To ennoble']), meaning('adjective', ['Tender and amiable.', 'Soft and mild.'])];
    expect(primaryMeaningIndex(gentle)).toBe(1);
  });

  it('keeps the dictionary order on a full tie', () => {
    expect(primaryMeaningIndex([meaning('noun', ['a']), meaning('noun', ['b'])])).toBe(0);
  });

  it('rewrites the headline sense and moves that meaning first', () => {
    const word = {
      id: 'happy-everyday', word: 'happy', partOfSpeech: 'noun', pronunciation: '', definition: 'A happy event, thing, person, etc.',
      synonyms: [], antonyms: [], difficulty: 'easy', category: 'everyday', meanings: happy,
    } as Word;
    const fixed = withPrimarySense(word);
    expect(fixed.partOfSpeech).toBe('adjective');
    expect(fixed.definition).toBe('Feeling or showing pleasure.');
    expect(fixed.example).toBe('She was happy to help.');
    expect(fixed.meanings!.map(m => m.partOfSpeech)).toEqual(['adjective', 'noun']);
  });

  it('leaves words without meanings alone', () => {
    const plain = { word: 'x', definition: 'y' } as Word;
    expect(withPrimarySense(plain)).toBe(plain);
  });
});
