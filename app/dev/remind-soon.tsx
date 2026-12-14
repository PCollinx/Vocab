/**
 * Dev builds only: wordwise:///dev/remind-soon?slot=3 schedules a real word
 * reminder for today's 4th word, 5 seconds from now, then returns to Home.
 * Lets the Maestro notification flow tap a genuine reminder. Release builds
 * just go to Home.
 */
import { useEffect } from "react";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../../src/store/appStore";
import { scheduleReminderSoon } from "../../src/services/notificationService";

export default function RemindSoon() {
  const router = useRouter();
  const { slot } = useLocalSearchParams<{ slot?: string }>();

  useEffect(() => {
    if (!__DEV__) return;
    const { dailyWords } = useAppStore.getState();
    const i = Math.max(0, Math.min(dailyWords.length - 1, Number(slot) || 0));
    if (dailyWords[i]) scheduleReminderSoon(dailyWords[i], i, 5);
    router.replace("/(tabs)");
  }, [slot, router]);

  if (!__DEV__) return <Redirect href="/(tabs)" />;
  return null;
}
