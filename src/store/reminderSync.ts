/**
 * Keeps the scheduled word reminders matched to the words Home shows.
 *
 * A week of word reminders, one per slot, each repeating weekly on its
 * weekday and time, using the same daily pick as Home (utils/wordPlan.ts).
 * Phones only repeat fixed text, so repeating weekly is what keeps reminders
 * coming however long the app stays closed. They are rewritten with fresh
 * words whenever something they depend on changes (the reminder settings,
 * the goal, today's words, a word being learned), when the app opens on a new
 * day, and when the phone runs the background refresh
 * (services/backgroundRefresh.ts).
 */
import { AppState as RNAppState } from 'react-native';
import { useAppStore } from './appStore';
import type { AppState } from './types';
import type { Word } from '../types';
import { getWords } from '../services/dictionaryApi';
import { scheduleWordReminders } from '../services/notificationService';
import { buildReminderSlots, planDailyEntries, type ReminderDay } from '../utils/wordPlan';
import { localDateKey } from '../utils/date';

/** One week of slots (at most 35; iOS keeps 64 at once). */
const DAYS_AHEAD = 7;
const DEBOUNCE_MS = 800;

/** Rewrites every reminder from the current state. */
export async function syncReminders(now: Date = new Date()): Promise<void> {
  // Log what the old schedule sent before it's replaced.
  useAppStore.getState().collectReminderHistory();
  const s = useAppStore.getState();
  useAppStore.setState({ isSchedulingReminders: true });
  try {
    if (!s.reminderEnabled) {
      await scheduleWordReminders([]);
      useAppStore.setState({ scheduledReminders: [] });
      return;
    }
    const goal = Math.max(1, s.dailyGoal);
    const today = localDateKey(now);
    const days: ReminderDay[] = [];
    // Today's slots that have passed repeat next on the same weekday next
    // week, so plan one extra day and keep each slot's next week only.
    for (let d = 0; d <= DAYS_AHEAD; d++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      // Today's words are whatever Home already has (they may have been
      // refreshed); other days are planned exactly as Home will pick them.
      const words: Word[] =
        d === 0 && s.dailyWordsDate === today && s.dailyWords.length > 0
          ? s.dailyWords.slice(0, goal)
          : (await getWords(planDailyEntries(date, goal, s.learnedWords))).slice(0, goal);
      days.push({ date, words });
    }
    const learnedIds = new Set(s.learnedWords.map((w) => w.wordId.toLowerCase()));
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + DAYS_AHEAD, now.getHours(), now.getMinutes());
    const slots = buildReminderSlots(days, learnedIds, s.reminderTime, s.notificationInterval, now).filter(
      (slot) => slot.at <= weekEnd,
    );
    const scheduled = await scheduleWordReminders(slots);
    // Kept to log each reminder once it goes off; nothing if none could be set.
    useAppStore.setState({
      scheduledReminders: !scheduled ? [] : slots.map(({ at, word }) => ({
        at: at.toISOString(),
        word: word.word,
        definition: word.definition,
        partOfSpeech: word.partOfSpeech,
      })),
    });
  } catch (error) {
    if (__DEV__) console.error('Error syncing reminders:', error);
  } finally {
    useAppStore.setState({ isSchedulingReminders: false });
  }
}

/** Whether a state change affects what the reminders should say or when. */
function remindersChanged(a: AppState, b: AppState): boolean {
  return (
    a.reminderEnabled !== b.reminderEnabled ||
    a.reminderTime !== b.reminderTime ||
    a.notificationInterval !== b.notificationInterval ||
    a.dailyGoal !== b.dailyGoal ||
    a.dailyWordsDate !== b.dailyWordsDate ||
    a.dailyWords !== b.dailyWords ||
    a.learnedWords !== b.learnedWords
  );
}

let started = false;

/** Starts keeping reminders in step. Call once, after saved state has loaded. */
export function startReminderSync(): () => void {
  if (started) return () => {};
  started = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastSyncDay = localDateKey();
  const sync = () => {
    lastSyncDay = localDateKey();
    syncReminders();
  };
  const soon = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(sync, DEBOUNCE_MS);
  };

  sync();
  const unsubscribe = useAppStore.subscribe((state, prev) => {
    if (remindersChanged(state, prev)) soon();
  });
  const appState = RNAppState.addEventListener('change', (next) => {
    if (next === 'active' && localDateKey() !== lastSyncDay) soon();
  });

  return () => {
    started = false;
    if (timer) clearTimeout(timer);
    unsubscribe();
    appState.remove();
  };
}
