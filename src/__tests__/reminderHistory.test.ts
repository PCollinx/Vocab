import {
  groupByDay,
  mergeHistory,
  nextReminderAt,
  passedReminders,
  reminderId,
  wordsToLearn,
  type ReminderLogItem,
  type ScheduledReminder,
} from '../utils/reminderHistory';
import { migratePersistedState } from '../store/persist';

const at = (d: number, h: number) => new Date(2026, 11, d, h, 0).toISOString();
const scheduled = (d: number, h: number, word: string): ScheduledReminder => ({ at: at(d, h), word, definition: `meaning of ${word}` });
const log = (d: number, h: number, word: string): ReminderLogItem => ({
  id: reminderId(new Date(at(d, h))),
  word,
  definition: '',
  at: at(d, h),
});

describe('passedReminders', () => {
  const schedule = [scheduled(15, 9, 'alpha'), scheduled(15, 13, 'beta'), scheduled(16, 9, 'gamma')];

  it('logs only the reminders that have gone off', () => {
    const items = passedReminders(schedule, new Date(2026, 11, 15, 12));
    expect(items.map((i) => [i.id, i.word])).toEqual([['2026-12-15 09:00', 'alpha']]);
  });

  it('logs weekly repeats when the schedule was never rewritten', () => {
    const items = passedReminders(schedule, new Date(2026, 11, 23, 10));
    expect(items.map((i) => i.id).sort()).toEqual([
      '2026-12-15 09:00', '2026-12-15 13:00', '2026-12-16 09:00',
      '2026-12-22 09:00', '2026-12-22 13:00', '2026-12-23 09:00',
    ]);
  });
});

describe('mergeHistory', () => {
  it('adds new reminders once, newest first', () => {
    const history = [log(15, 9, 'alpha')];
    const merged = mergeHistory(history, [log(15, 9, 'alpha'), log(15, 13, 'beta')]);
    expect(merged.map((i) => i.word)).toEqual(['beta', 'alpha']);
  });

  it('keeps the same list when nothing is new', () => {
    const history = [log(15, 9, 'alpha')];
    expect(mergeHistory(history, [])).toBe(history);
  });
});

describe('nextReminderAt', () => {
  const schedule = [scheduled(15, 9, 'alpha'), scheduled(15, 15, 'beta')];

  it('is the next one still to go off', () => {
    expect(nextReminderAt(schedule, new Date(2026, 11, 15, 12))?.getHours()).toBe(15);
  });

  it('rolls over to next week once all have gone off', () => {
    const next = nextReminderAt(schedule, new Date(2026, 11, 15, 16))!;
    expect([next.getDate(), next.getHours()]).toEqual([22, 9]);
  });

  it('is null with nothing scheduled', () => {
    expect(nextReminderAt([], new Date())).toBeNull();
  });
});

describe('groupByDay and wordsToLearn', () => {
  const history = [log(15, 13, 'beta'), log(15, 9, 'alpha'), log(14, 9, 'beta'), log(14, 7, 'gamma')];

  it('groups by the day each went off', () => {
    expect(groupByDay(history).map((g) => [g.dateKey, g.items.length])).toEqual([
      ['2026-12-15', 2],
      ['2026-12-14', 2],
    ]);
  });

  it('lists each unlearned word once, newest first', () => {
    expect(wordsToLearn(history, new Set(['alpha']))).toEqual(['beta', 'gamma']);
  });
});

describe('migrating saved history (v3)', () => {
  it('renames receivedAt to at', () => {
    const out = migratePersistedState(
      { notificationHistory: [{ id: 'n1', word: 'calm', definition: '', receivedAt: '2026-03-01T09:00:00.000Z' }] },
      2,
    );
    expect(out.notificationHistory).toEqual([{ id: 'n1', word: 'calm', definition: '', at: '2026-03-01T09:00:00.000Z' }]);
  });
});
