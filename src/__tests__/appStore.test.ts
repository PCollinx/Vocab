import { useAppStore, migratePersistedState } from '../store/appStore';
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

const reset = () =>
  useAppStore.setState({
    learnedWords: [], totalWordsLearned: 0, currentStreak: 0, longestStreak: 0,
    lastActiveDate: null, bookmarkedWords: [],
  });

describe('streaks', () => {
  beforeEach(reset);

  it('starts a streak on first activity', () => {
    useAppStore.getState().updateStreak();
    const s = useAppStore.getState();
    expect(s.currentStreak).toBe(1);
    expect(s.lastActiveDate).toBe(localDateKey());
  });

  it('extends a streak from yesterday and tracks the longest', () => {
    useAppStore.setState({ lastActiveDate: shiftDateKey(-1), currentStreak: 4, longestStreak: 4 });
    useAppStore.getState().updateStreak();
    expect(useAppStore.getState().currentStreak).toBe(5);
    expect(useAppStore.getState().longestStreak).toBe(5);
  });

  it('only counts once per day', () => {
    useAppStore.setState({ lastActiveDate: localDateKey(), currentStreak: 2 });
    useAppStore.getState().updateStreak();
    expect(useAppStore.getState().currentStreak).toBe(2);
  });

  it('restarts after a missed day but keeps the longest streak', () => {
    useAppStore.setState({ lastActiveDate: shiftDateKey(-3), currentStreak: 6, longestStreak: 9 });
    useAppStore.getState().updateStreak();
    expect(useAppStore.getState().currentStreak).toBe(1);
    expect(useAppStore.getState().longestStreak).toBe(9);
  });

  it('shows a broken streak as 0 on app open', () => {
    useAppStore.setState({ lastActiveDate: shiftDateKey(-2), currentStreak: 5 });
    useAppStore.getState().checkAndUpdateStreak();
    expect(useAppStore.getState().currentStreak).toBe(0);
  });

  it('keeps yesterday\'s streak alive on app open', () => {
    useAppStore.setState({ lastActiveDate: shiftDateKey(-1), currentStreak: 5 });
    useAppStore.getState().checkAndUpdateStreak();
    expect(useAppStore.getState().currentStreak).toBe(5);
  });
});

describe('markWordLearned', () => {
  beforeEach(reset);

  it('stores keys lowercase and counts each word once', () => {
    const { markWordLearned } = useAppStore.getState();
    markWordLearned('Serene');
    markWordLearned('serene');
    const s = useAppStore.getState();
    expect(s.learnedWords).toHaveLength(1);
    expect(s.learnedWords[0].wordId).toBe('serene');
    expect(s.learnedWords[0].timesReviewed).toBe(2);
    expect(s.totalWordsLearned).toBe(1);
    expect(s.currentStreak).toBe(1);
  });
});

describe('toggleBookmark', () => {
  beforeEach(reset);

  it('adds then removes a bookmark', () => {
    const w = { id: 'serene-everyday', word: 'serene' } as any;
    useAppStore.getState().toggleBookmark(w);
    expect(useAppStore.getState().isWordBookmarked('serene-everyday')).toBe(true);
    useAppStore.getState().toggleBookmark(w);
    expect(useAppStore.getState().bookmarkedWords).toHaveLength(0);
  });
});

describe('migratePersistedState', () => {
  it('upgrades v0 data: system theme, no weeklyActivity, lowercase learned keys', () => {
    const v0 = {
      isDarkMode: false,
      weeklyActivity: [true, false],
      learnedWords: [{ wordId: 'Serene', lastReviewed: 'x' }],
    };
    const out = migratePersistedState(v0, 0);
    expect(out.isDarkMode).toBeNull();
    expect(out.weeklyActivity).toBeUndefined();
    expect(out.learnedWords[0].wordId).toBe('serene');
  });

  it('keeps an explicit dark-mode choice', () => {
    expect(migratePersistedState({ isDarkMode: true }, 0).isDarkMode).toBe(true);
  });

  it('leaves current-version data alone', () => {
    const v2 = { isDarkMode: false, learnedWords: [{ wordId: 'Keep' }] };
    expect(migratePersistedState({ ...v2 }, 2)).toEqual(v2);
  });
});
