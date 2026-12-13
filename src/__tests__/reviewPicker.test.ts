import { pickReviewWords, pickSavedWords } from '../utils/reviewPicker';
import { goalHeadline } from '../utils/progressStats';
import { Word, WordProgress } from '../types';

const word = (wordId: string, lastReviewed: string, timesReviewed = 1): WordProgress => ({
  wordId, learned: true, masteryLevel: 1, lastReviewed, timesReviewed, timesCorrect: 1,
});

const learned = [
  word('serene', '2026-12-09T10:00:00', 1),
  word('ephemeral', '2026-12-03T10:00:00', 1),
  word('tenacious', '2026-12-01T10:00:00', 3),
  word('obscure', '2026-12-05T10:00:00', 2),
  word('lucid', '2026-12-09T12:00:00', 4),
];

describe('pickReviewWords', () => {
  it('puts the least practised first, oldest breaking ties', () => {
    expect(pickReviewWords(learned, 3)).toEqual(['ephemeral', 'serene', 'obscure']);
  });

  it('puts the given day first, then tops up with review words', () => {
    expect(pickReviewWords(learned, 4, '2026-12-09')).toEqual(['serene', 'lucid', 'ephemeral', 'obscure']);
  });

  it('returns what there is when there are fewer words than asked', () => {
    expect(pickReviewWords(learned.slice(0, 2), 5)).toHaveLength(2);
  });
});

describe('goalHeadline', () => {
  it('counts down, then celebrates', () => {
    expect(goalHeadline(3, 5)).toBe('2 more words to hit today’s goal');
    expect(goalHeadline(4, 5)).toBe('1 more word to hit today’s goal');
    expect(goalHeadline(5, 5)).toBe('Daily goal met!');
    expect(goalHeadline(7, 5)).toBe('Goal smashed: 7 words today');
  });
});

const saved = (w: string): Word => ({
  id: `${w}-everyday`, word: w, partOfSpeech: 'adjective', definition: `${w} meaning`,
  pronunciation: '', synonyms: [], antonyms: [], difficulty: 'medium', category: 'everyday',
});

describe('pickSavedWords', () => {
  // Saved ids carry the category; learned ids are the bare, lower-case word.
  const savedWords = [saved('Lucid'), saved('candid'), saved('serene'), saved('frugal'), saved('tenacious')];

  it('puts words still to learn first, in saved order, then learned ones least practised first', () => {
    expect(pickSavedWords(savedWords, learned, 5).map(w => w.word))
      .toEqual(['candid', 'frugal', 'serene', 'tenacious', 'Lucid']);
  });

  it('stops at the count asked for', () => {
    expect(pickSavedWords(savedWords, learned, 2).map(w => w.word)).toEqual(['candid', 'frugal']);
  });
});
