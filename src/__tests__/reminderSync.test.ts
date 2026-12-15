import { useAppStore } from '../store/appStore';
import { syncReminders } from '../store/reminderSync';
import { scheduleWordReminders } from '../services/notificationService';
import type { ReminderSlot } from '../utils/wordPlan';

jest.mock('../services/firebase', () => ({ auth: { currentUser: null }, db: {} }));
jest.mock('firebase/auth', () => ({}));
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }));
jest.mock('../services/appleAuth', () => ({}));
jest.mock('expo-file-system/legacy', () => ({ deleteAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('../services/notificationService', () => ({
  scheduleWordReminders: jest.fn(() => Promise.resolve(true)),
  cancelAllNotifications: jest.fn(() => Promise.resolve()),
}));

const scheduled = () => (scheduleWordReminders as jest.Mock).mock.calls.at(-1)[0] as ReminderSlot[];

describe('syncReminders', () => {
  beforeEach(() => {
    (scheduleWordReminders as jest.Mock).mockClear();
    useAppStore.setState({
      reminderEnabled: true,
      reminderTime: '09:00',
      notificationInterval: 2,
      dailyGoal: 5,
      dailyWords: [],
      dailyWordsDate: null,
      learnedWords: [],
    });
  });

  it('writes one week of slots, each weekday and time once', async () => {
    // Midday: today's 09:00 and 11:00 have passed, so they come from next week.
    const now = new Date(2026, 11, 15, 12, 0);
    await syncReminders(now);
    const slots = scheduled();
    expect(slots).toHaveLength(35);
    const keys = slots.map((s) => `${s.at.getDay()} ${s.at.getHours()}`);
    expect(new Set(keys).size).toBe(35);
    expect(slots.every((s) => s.at > now)).toBe(true);
    expect(slots.filter((s) => s.dateKey === '2026-12-22').map((s) => s.at.getHours())).toEqual([9, 11]);
    expect(slots.filter((s) => s.dateKey === '2026-12-15').map((s) => s.at.getHours())).toEqual([13, 15, 17]);
  });

  it("uses Home's words for today", async () => {
    const now = new Date(2026, 11, 15, 8, 0);
    const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'].map((w) => ({
      id: w, word: w, partOfSpeech: 'noun', pronunciation: '', definition: w,
      synonyms: [], antonyms: [], difficulty: 'easy' as const, category: 'everyday' as const,
    }));
    useAppStore.setState({ dailyWords: words, dailyWordsDate: '2026-12-15' });
    await syncReminders(now);
    expect(scheduled().filter((s) => s.dateKey === '2026-12-15').map((s) => s.word.word)).toEqual([
      'alpha', 'beta', 'gamma', 'delta', 'epsilon',
    ]);
  });

  it('cancels everything when reminders are off', async () => {
    useAppStore.setState({ reminderEnabled: false });
    await syncReminders();
    expect(scheduled()).toEqual([]);
  });
});
