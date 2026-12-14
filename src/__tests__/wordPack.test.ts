import { PACK_WORDS, getPackedEntry } from '../data/wordPack';
import { CURATED_WORDS, getRandomWords, getWordForDate, CATEGORY_INFO } from '../data/wordList';
import { getWord, clearWordCache } from '../services/dictionaryApi';

describe('word pack', () => {
  it('has a unique, complete entry for every curated word', () => {
    expect(CURATED_WORDS).toBe(PACK_WORDS);
    const words = PACK_WORDS.map((w) => w.word);
    expect(new Set(words).size).toBe(words.length);
    for (const { word, category, difficulty } of PACK_WORDS) {
      expect(CATEGORY_INFO[category]).toBeDefined();
      expect(['easy', 'medium', 'hard']).toContain(difficulty);
      const packed = getPackedEntry(word);
      expect(packed?.api.meanings[0]?.definitions[0]?.definition).toBeTruthy();
    }
  });

  it('serves curated words without the network', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch' as never);
    clearWordCache();
    const { word, category, difficulty } = PACK_WORDS[0];
    const result = await getWord(word);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result?.word).toBe(word);
    expect(result?.category).toBe(category);
    expect(result?.difficulty).toBe(difficulty);
    expect(result?.definition).toBeTruthy();
    fetchSpy.mockRestore();
  });

  it('lets a caller override the category', async () => {
    clearWordCache();
    const result = await getWord(PACK_WORDS[0].word, 'arts', 'hard');
    expect(result?.category).toBe('arts');
    expect(result?.difficulty).toBe('hard');
  });

  it("shows the sense chosen for the word's category", async () => {
    clearWordCache();
    // The dictionary's best-ranked sense of "browser" is "a person or animal
    // who browses"; the pack stores the web browser for Technology.
    const browser = await getWord('browser');
    expect(browser?.category).toBe('technology');
    expect(browser?.definition).toBe(getPackedEntry('browser')?.api.meanings[0].definitions[0].definition);
    expect(browser?.definition).toMatch(/web/i);
  });

  it('returns null for words outside the pack', () => {
    expect(getPackedEntry('qwertyuiop')).toBeNull();
  });
});

describe('word list helpers', () => {
  it('picks distinct random words and honours exclusions', () => {
    const exclude = PACK_WORDS.slice(0, 50).map((w) => w.word);
    const picks = getRandomWords(20, exclude);
    expect(picks).toHaveLength(20);
    expect(new Set(picks.map((p) => p.word)).size).toBe(20);
    expect(picks.some((p) => exclude.includes(p.word))).toBe(false);
  });

  it('gives a stable word per day and different words on consecutive days', () => {
    const a = getWordForDate(new Date(2027, 0, 1, 9));
    expect(getWordForDate(new Date(2027, 0, 1, 23))).toBe(a);
    expect(getWordForDate(new Date(2027, 0, 2, 9))).not.toBe(a);
  });

  it('reaches past the first 366 words over time', () => {
    const seen = new Set<string>();
    for (let d = 0; d < 800; d++) seen.add(getWordForDate(new Date(2027, 0, 1 + d)).word);
    expect(seen.size).toBeGreaterThan(366);
  });
});
