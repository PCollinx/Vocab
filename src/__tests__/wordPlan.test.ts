import { buildReminderSlots, planDailyEntries, reminderText, reminderTimes } from '../utils/wordPlan';
import { getWordForDate } from '../data/wordList';
import type { Word, WordProgress } from '../types';

const word = (name: string, extra: Partial<Word> = {}): Word => ({
  id: name,
  word: name,
  partOfSpeech: 'noun',
  pronunciation: '',
  definition: `meaning of ${name}`,
  synonyms: [],
  antonyms: [],
  difficulty: 'easy',
  category: 'everyday',
  ...extra,
});

const learned = (wordId: string, lastReviewed: string): WordProgress => ({
  wordId,
  learned: true,
  masteryLevel: 1,
  lastReviewed,
  timesReviewed: 1,
  timesCorrect: 1,
});

describe('planDailyEntries', () => {
  const day = new Date(2026, 11, 20);

  it('picks the same words for the same day every time', () => {
    expect(planDailyEntries(day, 5, [])).toEqual(planDailyEntries(new Date(2026, 11, 20, 18, 30), 5, []));
  });

  it('starts with the calendar word and differs from day to day', () => {
    const plan = planDailyEntries(day, 5, []);
    expect(plan[0]).toEqual(getWordForDate(day));
    expect(plan).toHaveLength(9);
    expect(planDailyEntries(new Date(2026, 11, 21), 5, []).slice(1)).not.toEqual(plan.slice(1));
  });

  it('leaves out words learned in the 30 days before that day', () => {
    const plan = planDailyEntries(day, 5, []);
    const recent = plan[1].word;
    const withRecent = planDailyEntries(day, 5, [learned(recent, new Date(2026, 11, 10).toISOString())]);
    expect(withRecent.map((e) => e.word)).not.toContain(recent);
    // Learned longer ago than that: the plan is unchanged.
    expect(planDailyEntries(day, 5, [learned(recent, new Date(2026, 9, 1).toISOString())])).toEqual(plan);
  });
});

describe('reminderTimes', () => {
  it('spaces reminders by the interval', () => {
    expect(reminderTimes('09:00', 2, 5)).toEqual(['09:00', '11:00', '13:00', '15:00', '17:00']);
  });

  it('never runs past midnight', () => {
    expect(reminderTimes('20:00', 4, 5)).toEqual(['20:00']);
    expect(reminderTimes('21:30', 1, 5)).toEqual(['21:30', '22:30', '23:30']);
  });
});

describe('buildReminderSlots', () => {
  const today = new Date(2026, 11, 15);
  const tomorrow = new Date(2026, 11, 16);
  const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'].map((w) => word(w));

  it('gives each slot of each day one of its words, in order', () => {
    const slots = buildReminderSlots(
      [{ date: tomorrow, words }],
      new Set(),
      '09:00',
      2,
      new Date(2026, 11, 15, 12),
    );
    expect(slots.map((s) => [s.at.getHours(), s.word.word, s.slotIndex, s.dateKey])).toEqual([
      [9, 'alpha', 0, '2026-12-16'],
      [11, 'beta', 1, '2026-12-16'],
      [13, 'gamma', 2, '2026-12-16'],
      [15, 'delta', 3, '2026-12-16'],
      [17, 'epsilon', 4, '2026-12-16'],
    ]);
  });

  it('drops passed slots and skips learned words', () => {
    const slots = buildReminderSlots(
      [{ date: today, words }],
      new Set(['gamma']),
      '09:00',
      2,
      new Date(2026, 11, 15, 12),
    );
    // 09:00 and 11:00 have passed (alpha, beta); gamma is learned.
    expect(slots.map((s) => [s.at.getHours(), s.word.word])).toEqual([
      [13, 'delta'],
      [15, 'epsilon'],
    ]);
  });

  it('caps a day at five reminders and at the goal', () => {
    const many = Array.from({ length: 8 }, (_, i) => word(`w${i}`));
    expect(buildReminderSlots([{ date: tomorrow, words: many }], new Set(), '08:00', 1, today)).toHaveLength(5);
    expect(buildReminderSlots([{ date: tomorrow, words: many.slice(0, 3) }], new Set(), '08:00', 1, today)).toHaveLength(3);
  });
});

describe('reminderText', () => {
  it('titles with the word and its part of speech, and gives the meaning', () => {
    expect(reminderText(word('ephemeral', { partOfSpeech: 'adjective', definition: 'lasting a very short time' }))).toEqual({
      title: 'Ephemeral · adjective',
      body: 'Lasting a very short time.',
    });
  });

  it('adds the example when there is room', () => {
    const { body } = reminderText(word('ephemeral', { definition: 'Lasting a very short time.', example: 'Fame is ephemeral.' }));
    expect(body).toBe('Lasting a very short time.\n“Fame is ephemeral.”');
  });

  it('shortens a long meaning', () => {
    const { body } = reminderText(word('x', { definition: 'a'.repeat(300) }));
    expect(body.length).toBeLessThanOrEqual(141);
    expect(body.endsWith('…')).toBe(true);
  });
});
