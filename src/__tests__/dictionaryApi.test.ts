import { transformAPIResponse } from '../services/dictionaryApi';
import { DictionaryAPIResponse } from '../types';


const api: DictionaryAPIResponse = {
  word: 'serene',
  phonetics: [{ text: '' }, { text: '/səˈriːn/', audio: 'https://x/serene.ogg' }, { audio: 'https://x/serene.mp3' }],
  meanings: [
    {
      partOfSpeech: 'adjective',
      definitions: [
        { definition: 'Calm and peaceful.', example: 'a serene lake', synonyms: ['tranquil'], antonyms: [] },
        { definition: 'Unclouded.', synonyms: ['calm'], antonyms: ['stormy'] },
      ],
      synonyms: ['calm', 'peaceful'],
      antonyms: ['agitated'],
    },
    { partOfSpeech: 'noun', definitions: [{ definition: 'A serene expanse.', synonyms: [], antonyms: [] }], synonyms: [], antonyms: [] },
  ],
} as any;

describe('transformAPIResponse', () => {
  const w = transformAPIResponse(api, 'literature', 'hard');

  it('takes the primary meaning and definition', () => {
    expect(w.word).toBe('serene');
    expect(w.partOfSpeech).toBe('adjective');
    expect(w.definition).toBe('Calm and peaceful.');
    expect(w.example).toBe('a serene lake');
    expect(w.category).toBe('literature');
    expect(w.difficulty).toBe('hard');
  });

  it('keeps every meaning', () => {
    expect(w.meanings).toHaveLength(2);
    expect(w.meanings?.[1].partOfSpeech).toBe('noun');
  });

  it('prefers phonetic text that exists and mp3 audio', () => {
    expect(w.pronunciation).toBe('/səˈriːn/');
    expect(w.audioUrl).toBe('https://x/serene.mp3');
  });

  it('de-duplicates synonyms and antonyms across meanings and definitions', () => {
    expect(w.synonyms).toEqual(['calm', 'peaceful', 'tranquil']);
    expect(w.antonyms).toEqual(['agitated', 'stormy']);
  });
});
