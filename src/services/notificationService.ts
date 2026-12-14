/**
 * Notification Service
 * Handles scheduling word reminders throughout the day.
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

// Runtime reference — null when not available (Expo Go on Android)
let Notifications: typeof NotificationsType | null = null;
let SchedulableTriggerInputTypes: typeof NotificationsType.SchedulableTriggerInputTypes | null = null;
let notificationsAvailable = false;

try {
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
 * What a word reminder says and carries. The tap handler in app/_layout.tsx
 * reads `data` to open Home on the right word.
 */
function reminderContent(word: Word | null, slotIndex: number, dateKey: string) {
  return {
    title: '📚 WordWise — Word of the Hour',
    body: word
      ? `Today's word: "${word.word}" — do you know what it means? Tap to find out!`
      : "Your daily words are waiting. Open WordWise and keep your streak alive! 🔥",
    data: word ? { word: word.word, definition: word.definition, slotIndex, dateKey } : {},
  };
}

/**
 * Schedules up to 5 daily repeating reminders starting from reminderTime,
 * each spaced intervalHours apart. Each slot is tied to a specific daily word.
 */
export async function scheduleWordReminders(
  words: Word[],
  reminderTime: string,
  intervalHours: number = 2
): Promise<boolean> {
  if (!notificationsAvailable || !Notifications || !SchedulableTriggerInputTypes) return false;
  if (words.length === 0) return false; // Don't cancel existing notifications if we have nothing to replace them with
  try {
    await cancelAllNotifications();

    const [startHour, startMinute] = reminderTime.split(':').map(Number);
    const SLOTS = Math.min(words.length, 5);
    const spacingMinutes = intervalHours * 60;
    const notificationIds: string[] = [];
    // These are DAILY-repeating triggers — their content is fixed at schedule
    // time and won't update on its own as the app's daily word set changes.
    // Tagging each slot with the date it was scheduled for and its position
    // lets the tap handler tell a same-day slot (safe to jump to by index)
    // from a stale one left over from a day the app wasn't reopened.
    const dateKey = localDateKey();

    for (let i = 0; i < SLOTS; i++) {
      const totalMinutes = startHour * 60 + startMinute + i * spacingMinutes;
      const hour = Math.floor(totalMinutes / 60) % 24;
      const minute = totalMinutes % 60;

      try {
        const id = await Notifications.scheduleNotificationAsync({
          content: reminderContent(words[i] ?? null, i, dateKey),
          trigger: Platform.OS === 'android'
            ? {
                type: SchedulableTriggerInputTypes.DAILY,
                hour,
                minute,
                channelId: 'default',
              }
            : {
                type: SchedulableTriggerInputTypes.CALENDAR,
                hour,
                minute,
                repeats: true,
              },
        });
        notificationIds.push(id);
      } catch (error) {
        if (__DEV__) console.error(`Error scheduling reminder slot ${i}:`, error);
      }
    }

    return notificationIds.length > 0;
  } catch (error) {
    if (__DEV__) console.error('Error scheduling word reminders:', error);
    return false;
  }
}

/**
 * Test aid: one reminder for today's word at `slotIndex`, exactly like the
 * daily ones, `delaySeconds` from now. Used by the dev-only remind-soon link.
 */
export async function scheduleReminderSoon(
  word: Word,
  slotIndex: number,
  delaySeconds = 5
): Promise<string | null> {
  if (!notificationsAvailable || !Notifications || !SchedulableTriggerInputTypes) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: reminderContent(word, slotIndex, localDateKey()),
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
