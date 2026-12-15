import { shiftStoredDates } from '../utils/timeTravel';
import { useAppStore } from '../store/appStore';
import { localDateKey, shiftDateKey } from '../utils/date';

jest.mock('../services/firebase', () => ({ auth: { currentUser: null }, db: {} }));
jest.mock('firebase/auth', () => ({}));
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }));
jest.mock('../services/appleAuth', () => ({}));
jest.mock('../services/dictionaryApi', () => ({ getWord: jest.fn(), getWords: jest.fn(), searchWords: jest.fn() }));
jest.mock('../services/notificationService', () => ({
  scheduleWordReminders: jest.fn(() => Promise.resolve(true)),
  cancelAllNotifications: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-file-system/legacy', () => ({ deleteAsync: jest.fn(() => Promise.resolve()) }));

const base = {
  lastActiveDate: '2026-03-01',
  dailyWordsDate: '2026-03-01',
  todayWordDate: null,
  goalCelebratedDate: '2026-03-01',
  learnedWords: [{ wordId: 'calm', learned: true, masteryLevel: 1, lastReviewed: '2026-03-01T10:00:00.000Z', timesReviewed: 1, timesCorrect: 1 }],
  quizHistory: [{ date: '2026-03-01T11:00:00.000Z', score: 4, total: 5 }],
  notificationHistory: [{ id: 'n1', word: 'calm', definition: '', at: '2026-03-01T09:00:00.000Z' }],
  scheduledReminders: [{ at: '2026-03-02T09:00:00.000Z', word: 'calm', definition: '' }],
};

describe('shiftStoredDates', () => {
  it('moves every stored date back, across a month boundary', () => {
    const out = shiftStoredDates(base, 1);
    expect(out.lastActiveDate).toBe('2026-02-28');
    expect(out.dailyWordsDate).toBe('2026-02-28');
    expect(out.goalCelebratedDate).toBe('2026-02-28');
    expect(out.todayWordDate).toBeNull();
    expect(out.learnedWords[0].lastReviewed).toBe('2026-02-28T10:00:00.000Z');
    expect(out.quizHistory[0].date).toBe('2026-02-28T11:00:00.000Z');
    expect(out.notificationHistory[0].at).toBe('2026-02-28T09:00:00.000Z');
    expect(out.scheduledReminders[0].at).toBe('2026-03-01T09:00:00.000Z');
  });

  it('does not change the input', () => {
    shiftStoredDates(base, 3);
    expect(base.lastActiveDate).toBe('2026-03-01');
  });
});

describe('streaks after time travel', () => {
  beforeEach(() =>
    useAppStore.setState({ learnedWords: [], currentStreak: 0, longestStreak: 0, lastActiveDate: null, quizHistory: [], notificationHistory: [] }),
  );

  const travel = (days: number) => {
    useAppStore.setState(shiftStoredDates(useAppStore.getState(), days));
    useAppStore.getState().checkAndUpdateStreak();
  };

  it('a day later, learning again extends the streak', () => {
    useAppStore.getState().updateStreak();
    travel(1);
    expect(useAppStore.getState().lastActiveDate).toBe(shiftDateKey(-1));
    expect(useAppStore.getState().currentStreak).toBe(1);
    useAppStore.getState().updateStreak();
    expect(useAppStore.getState().currentStreak).toBe(2);
  });

  it('missing a day resets the streak but keeps the best', () => {
    useAppStore.setState({ currentStreak: 3, longestStreak: 3, lastActiveDate: localDateKey() });
    travel(2);
    expect(useAppStore.getState().currentStreak).toBe(0);
    expect(useAppStore.getState().longestStreak).toBe(3);
  });
});
