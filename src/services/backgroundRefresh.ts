/**
 * Background refresh: now and then the phone wakes the app (without showing
 * it) to rewrite the week of word reminders with fresh words, so they keep
 * matching Home even when the app isn't opened.
 *
 * Android runs it about every 12 hours. iOS decides when, and runs it less
 * for apps that aren't opened; there the weekly repeat keeps reminders
 * coming regardless (see store/reminderSync.ts).
 *
 * The task is defined when this module loads, which index.js does before
 * anything else, as the phone may start the app just to run it.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { useAppStore } from '../store/appStore';
import { syncReminders } from '../store/reminderSync';

const TASK = 'wordwise-refresh-reminders';
const EVERY_MINUTES = 12 * 60;

/** Resolves once saved state has loaded from storage. */
function hydrated(): Promise<void> {
  if (useAppStore.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useAppStore.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });
}

TaskManager.defineTask(TASK, async () => {
  try {
    await hydrated();
    await syncReminders();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Asks the phone to run the refresh from now on. Safe to call on every launch. */
export async function registerBackgroundRefresh(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (await TaskManager.isTaskRegisteredAsync(TASK)) return;
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES });
  } catch (error) {
    if (__DEV__) console.warn('Background refresh unavailable:', error);
  }
}
