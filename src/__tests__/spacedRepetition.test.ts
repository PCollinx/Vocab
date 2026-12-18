import {
  afterAnswer,
  DAILY_REVIEW_CAP,
  dueWords,
  fadingSoonest,
  firstSchedule,
  nextReviewDay,
  planReviews,
  reviewLabel,
  strengthCounts,
  newerProgress,
  strengthOf,
} from '../utils/spacedRepetition';
import { pickReviewWords } from '../utils/reviewPicker';
import { WordProgress } from '../types';

const TODAY = '2026-12-18';
const w = (wordId: string, extra: Partial<WordProgress> = {}): WordProgress => ({
  wordId, learned: true, masteryLevel: 0, lastReviewed: '2026-12-10T10:00:00', timesReviewed: 1, timesCorrect: 1, ...extra,
});

describe('afterAnswer', () => {
  it('moves a due word up a step on a right answer', () => {
    const next = afterAnswer(w('lucid', { masteryLevel: 1, nextReview: TODAY }), true, TODAY);
    expect(next).toMatchObject({ masteryLevel: 2, nextReview: '2026-12-25', timesReviewed: 2, timesCorrect: 2 });
  });

  it('sends a missed word back to tomorrow', () => {
    const next = afterAnswer(w('lucid', { masteryLevel: 4, nextReview: '2026-12-01' }), false, TODAY);
    expect(next).toMatchObject({ masteryLevel: 0, nextReview: '2026-12-19', timesReviewed: 2, timesCorrect: 1 });
  });

  it('leaves the schedule alone when a word is practised before it is due', () => {
    const before = w('lucid', { masteryLevel: 2, nextReview: '2026-12-22' });
    expect(afterAnswer(before, true, TODAY)).toMatchObject({ masteryLevel: 2, nextReview: '2026-12-22', timesReviewed: 2 });
  });

  it('stays on the top step', () => {
    const next = afterAnswer(w('lucid', { masteryLevel: 5, nextReview: TODAY }), true, TODAY);
    expect(next).toMatchObject({ masteryLevel: 5, nextReview: '2027-03-18' });
  });
});

describe('firstSchedule', () => {
  it('brings a new word back tomorrow', () => {
    expect(firstSchedule(new Date(2026, 11, 31))).toEqual({ masteryLevel: 0, nextReview: '2027-01-01' });
  });
});

describe('planReviews', () => {
  it('returns the same list when nothing needs changing', () => {
    const list = [w('a', { nextReview: '2026-12-19' })];
    expect(planReviews(list, TODAY)).toBe(list);
  });

  it('spreads unscheduled words over the next two weeks, oldest first', () => {
    const list = Array.from({ length: 28 }, (_, i) =>
      w(`w${String(i).padStart(2, '0')}`, { masteryLevel: 3, lastReviewed: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00` }));
    const planned = planReviews(list, TODAY);
    expect(planned[0]).toMatchObject({ masteryLevel: 0, nextReview: '2026-12-19' });
    expect(planned[1].nextReview).toBe('2026-12-19');
    expect(planned[27].nextReview).toBe('2027-01-01');
    expect(dueWords(planned, TODAY)).toHaveLength(0);
  });

  it('keeps a day to the cap, moving the least overdue to tomorrow', () => {
    const list = Array.from({ length: DAILY_REVIEW_CAP + 3 }, (_, i) =>
      w(`w${String(i).padStart(2, '0')}`, { nextReview: `2026-12-${String(i + 1).padStart(2, '0')}` }));
    const planned = planReviews(list, TODAY);
    expect(dueWords(planned, TODAY)).toHaveLength(DAILY_REVIEW_CAP);
    expect(planned.slice(-3).map((x) => x.nextReview)).toEqual(['2026-12-19', '2026-12-19', '2026-12-19']);
    expect(planned[0].nextReview).toBe('2026-12-01');
  });
});

describe('labels and counts', () => {
  const list = [
    w('a', { nextReview: '2026-12-17' }),
    w('b', { masteryLevel: 2, nextReview: '2026-12-19' }),
    w('c', { masteryLevel: 3, nextReview: '2026-12-19' }),
    w('d', { masteryLevel: 5, nextReview: '2027-02-01' }),
  ];

  it('names strengths', () => {
    expect(list.map((x) => strengthOf(x))).toEqual(['New', 'Learning', 'Strong', 'Mastered']);
    expect(strengthCounts(list)).toEqual({ New: 1, Learning: 1, Strong: 1, Mastered: 1 });
  });

  it('says when a word comes back', () => {
    expect(list.slice(0, 3).map((x) => reviewLabel(x, TODAY))).toEqual(['Today', 'Tomorrow', 'Tomorrow']);
    expect(reviewLabel(w('e', { nextReview: '2026-12-25' }), TODAY)).toBe('In 7 days');
  });

  it('finds the next day with reviews', () => {
    expect(nextReviewDay(list, TODAY)).toEqual({ day: '2026-12-19', count: 2, inDays: 1 });
  });

  it('lists due and soonest words, most overdue first', () => {
    expect(dueWords(list, TODAY).map((x) => x.wordId)).toEqual(['a']);
    expect(fadingSoonest(list, 3).map((x) => x.wordId)).toEqual(['a', 'b', 'c']);
  });
});

describe('pickReviewWords with a schedule', () => {
  it('puts due words first, then the least practised', () => {
    const today = new Date();
    const key = (d: number) => {
      const x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    };
    const list = [
      w('fresh', { timesReviewed: 0, nextReview: key(3) }),
      w('due', { timesReviewed: 9, nextReview: key(0) }),
      w('late', { timesReviewed: 9, nextReview: key(-2) }),
    ];
    expect(pickReviewWords(list, 3)).toEqual(['late', 'due', 'fresh']);
  });
});

describe('newerProgress', () => {
  it('keeps the copy with more answers, even if its learned date is older', () => {
    const local = w('a', { timesReviewed: 4, nextReview: '2026-12-30' });
    const cloud = w('a', { timesReviewed: 2, lastReviewed: '2026-12-11T10:00:00' });
    expect(newerProgress(local, cloud)).toBe(local);
    expect(newerProgress(cloud, local)).toBe(local);
  });

  it('prefers a scheduled copy when the rest is equal', () => {
    const plain = w('a');
    const scheduled = w('a', { nextReview: '2026-12-20' });
    expect(newerProgress(plain, scheduled)).toBe(scheduled);
  });
});
