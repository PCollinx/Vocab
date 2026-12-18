/**
 * Notification Service
 * Schedules the word reminders and routes taps on them.
 *
 * expo-notifications throws during module initialization on Android Expo Go (SDK 53+).
 * To prevent this from crashing the whole app, we load the module at runtime via
 * require() inside a try-catch instead of using a top-level ES import.
 * `import type` is used only for TypeScript types — it compiles to nothing at runtime.
 */

import { Platform } from 'react-native';
import type * as NotificationsType from 'expo-notifications';
import { Word } from '../types';
import { localDateKey } from '../utils/date';
import { reminderText, type ReminderSlot } from '../utils/wordPlan';

// Runtime reference — null when not available (Expo Go on Android)
let Notifications: typeof NotificationsType | null = null;
let SchedulableTriggerInputTypes: typeof NotificationsType.SchedulableTriggerInputTypes | null = null;
let notificationsAvailable = false;

try {
  // Optional native module: Expo Go on Android doesn't include it.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('expo-notifications') as typeof NotificationsType;
  Notifications = mod;
  SchedulableTriggerInputTypes = mod.SchedulableTriggerInputTypes;

  mod.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  // Android 8+ requires a notification channel or notifications are silently dropped.
  // AndroidImportance enum: DEFAULT=5, HIGH=6 (not re-exported from main index)
  if (Platform.OS === 'android') {
    mod.setNotificationChannelAsync('default', {
      name: 'WordWise Reminders',
      importance: 5,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  notificationsAvailable = true;
} catch {
  if (__DEV__) console.warn('expo-notifications: not available in this environment. Use a development build for full notification support.');
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** The reminder tap that opened the app, if any (null when notifications are unavailable). */
export async function getLastNotificationResponse(): Promise<NotificationsType.NotificationResponse | null> {
  if (!Notifications) return null;
  return Notifications.getLastNotificationResponseAsync();
}

export async function getNotificationPermissionStatus(): Promise<string | null> {
  if (!notificationsAvailable || !Notifications) return null;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsAvailable || !Notifications) return false;
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    if (__DEV__) console.error('Error requesting notification permissions:', error);
    return false;
  }
}

export async function cancelAllNotifications(): Promise<void> {
  if (!notificationsAvailable || !Notifications) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    if (__DEV__) console.error('Error canceling notifications:', error);
  }
}

/**
 * What a word reminder says and carries: the word and its meaning. The tap
 * handler in app/_layout.tsx reads `data` to open Home on the right word.
 */
function reminderContent(slot: Pick<ReminderSlot, 'word' | 'slotIndex' | 'dateKey'>) {
  const { word, slotIndex, dateKey } = slot;
  return {
    ...reminderText(word),
    data: { word: word.word, definition: word.definition, partOfSpeech: word.partOfSpeech, slotIndex, dateKey },
  };
}

// Each run cancels everything and writes the new set; two overlapping runs
// would interleave and leave duplicates, so runs wait for the one before.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Replaces every scheduled reminder with one per slot, repeating weekly on
 * the slot's weekday and time. Each names the word Home shows on the slot's
 * next date (see utils/wordPlan.ts); if the app isn't opened or refreshed
 * for over a week, last week's words come round again rather than stopping.
 * An empty list just cancels them all.
 */
export function scheduleWordReminders(slots: ReminderSlot[]): Promise<boolean> {
  const run = queue.then(async () => {
    if (!notificationsAvailable || !Notifications || !SchedulableTriggerInputTypes) return false;
    await cancelAllNotifications();
    let scheduled = 0;
    for (const slot of slots) {
      try {
        await Notifications.scheduleNotificationAsync({
          content: reminderContent(slot),
          trigger: {
            type: SchedulableTriggerInputTypes.WEEKLY,
            weekday: slot.at.getDay() + 1, // 1 is Sunday
            hour: slot.at.getHours(),
            minute: slot.at.getMinutes(),
            ...(Platform.OS === 'android' && { channelId: 'default' }),
          },
        });
        scheduled++;
      } catch (error) {
        if (__DEV__) console.error(`Error scheduling reminder for ${slot.word.word}:`, error);
      }
    }
    if (__DEV__) console.log(`[reminders] scheduled ${scheduled} of ${slots.length} weekly reminders`);
    return scheduled > 0;
  });
  queue = run.catch(() => {});
  return run;
}

/**
 * Test aid: one reminder for today's word at `slotIndex`, exactly like the
 * real ones, `delaySeconds` from now. Used by the dev-only remind-soon link.
 */
export async function scheduleReminderSoon(
  word: Word,
  slotIndex: number,
  delaySeconds = 5
): Promise<string | null> {
  if (!notificationsAvailable || !Notifications || !SchedulableTriggerInputTypes) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: reminderContent({ word, slotIndex, dateKey: localDateKey() }),
      trigger: {
        type: SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
        ...(Platform.OS === 'android' && { channelId: 'default' }),
      },
    });
  } catch (error) {
    if (__DEV__) console.error('Error scheduling reminder:', error);
    return null;
  }
}

export async function getAllScheduledNotifications(): Promise<
  NotificationsType.NotificationRequest[]
> {
  if (!notificationsAvailable || !Notifications) return [];
  try {
    return await Notifications.getAllScheduledNotificationsAsync();
  } catch (error) {
    if (__DEV__) console.error('Error getting scheduled notifications:', error);
    return [];
  }
}

export function setupNotificationHandlers(
  onResponseCallback?: (response: NotificationsType.NotificationResponse) => void,
  onReceivedCallback?: (notification: NotificationsType.Notification) => void
): () => void {
  if (!notificationsAvailable || !Notifications) return () => {};

  const subscriptions: { remove: () => void }[] = [];

  try {
    if (onResponseCallback) {
      subscriptions.push(
        Notifications.addNotificationResponseReceivedListener(onResponseCallback)
      );
    }
    if (onReceivedCallback) {
      subscriptions.push(
        Notifications.addNotificationReceivedListener(onReceivedCallback)
      );
    }
  } catch (error) {
    if (__DEV__) console.error('Error setting up notification handlers:', error);
  }

  return () => {
    subscriptions.forEach(s => {
      try { s?.remove?.(); } catch {}
    });
  };
}
