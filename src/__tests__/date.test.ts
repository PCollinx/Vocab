import { localDateKey, shiftDateKey } from '../utils/date';

describe('localDateKey', () => {
  it('formats the local calendar date as YYYY-MM-DD', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('uses the local day, not the UTC day', () => {
    const lateEvening = new Date(2026, 11, 8, 23, 30);
    expect(localDateKey(lateEvening)).toBe('2026-12-08');
  });
});

describe('shiftDateKey', () => {
  it('moves across month and year boundaries', () => {
    expect(shiftDateKey(-1, new Date(2026, 0, 1, 12))).toBe('2025-12-31');
    expect(shiftDateKey(1, new Date(2026, 1, 28, 12))).toBe('2026-03-01');
  });

  it('is stable across a daylight-saving change', () => {
    const dstDay = new Date(2026, 2, 8, 12);
    expect(shiftDateKey(-1, dstDay)).toBe('2026-03-07');
    expect(shiftDateKey(1, dstDay)).toBe('2026-03-09');
  });
});
