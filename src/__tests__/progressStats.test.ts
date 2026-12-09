import { countsByDay, currentWeekKeys, dayStatus, monthCells } from '../utils/progressStats';
import { WordProgress } from '../types';

const learned = (iso: string): WordProgress => ({
  wordId: iso, learned: true, masteryLevel: 1, lastReviewed: iso, timesReviewed: 1, timesCorrect: 1,
});

describe('progressStats', () => {
  it('counts words per local day', () => {
    const counts = countsByDay([
      learned(new Date(2026, 11, 9, 8).toISOString()),
      learned(new Date(2026, 11, 9, 21).toISOString()),
      learned(new Date(2026, 11, 8, 12).toISOString()),
    ]);
    expect(counts.get('2026-12-09')).toBe(2);
    expect(counts.get('2026-12-08')).toBe(1);
  });

  it('builds a Monday-to-Sunday week', () => {
    // Wednesday, Dec 9 2026
    expect(currentWeekKeys(new Date(2026, 11, 9))).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
      '2026-12-11', '2026-12-12', '2026-12-13',
    ]);
    // A Sunday belongs to the week that started the Monday before
    expect(currentWeekKeys(new Date(2026, 11, 13))[0]).toBe('2026-12-07');
  });

  it('pads the month so the 1st lands on its weekday', () => {
    const cells = monthCells(new Date(2026, 11, 9)); // Dec 1 2026 is a Tuesday
    expect(cells[0]).toBeNull();
    expect(cells[1]).toEqual({ key: '2026-12-01', day: 1 });
    expect(cells.filter(Boolean)).toHaveLength(31);
  });

  it('rates a day against the goal', () => {
    expect(dayStatus('2026-12-08', '2026-12-09', 5, 5)).toBe('goal');
    expect(dayStatus('2026-12-08', '2026-12-09', 2, 5)).toBe('some');
    expect(dayStatus('2026-12-08', '2026-12-09', 0, 5)).toBe('none');
    expect(dayStatus('2026-12-10', '2026-12-09', 0, 5)).toBe('future');
  });
});
