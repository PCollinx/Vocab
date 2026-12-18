/**
 * Haptic feedback, kept to moments that mean something:
 * - success: a word learned, a right answer, the daily goal
 * - error: a wrong answer
 * - tap: saving a word
 * - select: switching tabs, word tabs and settings choices
 *
 * iOS follows the system "System Haptics" switch on its own. Every call is
 * fire-and-forget: a device without a vibration motor just stays quiet.
 */
import * as Haptics from 'expo-haptics';

const quiet = () => {};

export const haptics = {
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(quiet),
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet),
  select: () => Haptics.selectionAsync().catch(quiet),
};
