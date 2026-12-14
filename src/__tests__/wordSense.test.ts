import { cleanDefinition, primaryMeaningIndex, withPrimarySense } from '../utils/wordSense';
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

describe('related words follow the headline sense', () => {
  // "cutting": the verb is the main sense; "embankment" is the opposite of
  // a railway cutting (the noun) and must not show next to the verb.
  const cutting = {
    id: 'cutting-everyday', word: 'cutting', partOfSpeech: 'verb', pronunciation: '', definition: 'x',
    synonyms: ['cut'], antonyms: ['embankment'], difficulty: 'medium', category: 'everyday',
    meanings: [
      { ...meaning('verb', ['(heading) To incise.', 'To cut.', 'To trim.']) },
      { ...meaning('noun', ['A railway cutting.']), synonyms: ['cut'], antonyms: ['embankment'] },
    ],
  } as Word;

  it("uses only the primary meaning's synonyms and antonyms", () => {
    const fixed = withPrimarySense(cutting);
    expect(fixed.synonyms).toEqual([]);
    expect(fixed.antonyms).toEqual([]);
  });

  it('keeps them when they belong to the primary meaning', () => {
    const brave = {
      ...cutting, word: 'brave', synonyms: ['bold', 'x'], antonyms: ['cowardly', 'y'],
      meanings: [{ ...meaning('adjective', ['Strong in the face of fear.']), synonyms: ['bold'], antonyms: ['cowardly'] }],
    } as Word;
    const fixed = withPrimarySense(brave);
    expect(fixed.synonyms).toEqual(['bold']);
    expect(fixed.antonyms).toEqual(['cowardly']);
  });

  it('cleans the "(heading)" label off the headline definition and the meanings', () => {
    const fixed = withPrimarySense(cutting);
    expect(fixed.definition).toBe('To incise.');
    expect(fixed.meanings![0].definitions[0].definition).toBe('To incise.');
  });
});

describe('cleanDefinition', () => {
  it('drops a lone (heading) label', () => {
    expect(cleanDefinition('(heading) To incise, to cut into the surface of something.')).toBe('To incise, to cut into the surface of something.');
  });

  it('keeps the real labels next to it', () => {
    expect(cleanDefinition('(heading, social) To separate, remove, reject or reduce.')).toBe('(social) To separate, remove, reject or reduce.');
    expect(cleanDefinition('(transitive, heading) To cut.')).toBe('(transitive) To cut.');
  });

  it('leaves ordinary labels and text alone', () => {
    expect(cleanDefinition('(of fruit) To be fixed for growth.')).toBe('(of fruit) To be fixed for growth.');
    expect(cleanDefinition('A heading on a page.')).toBe('A heading on a page.');
  });
});
