/**
 * Dev builds only: wordwise:///dev/time-travel?days=1 makes it look as if
 * that many days have passed (see src/utils/timeTravel.ts), then returns to
 * Home. Used by the Maestro streak flow. Release builds just go to Home.
 *
 * Signed in, the shifted dates sync to the account like any other change:
 * only use it on test accounts.
 */
import { useEffect } from "react";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useAppStore } from "../../src/store/appStore";
import { shiftStoredDates } from "../../src/utils/timeTravel";

export default function TimeTravel() {
  const router = useRouter();
  const { days } = useLocalSearchParams<{ days?: string }>();

  useEffect(() => {
    if (!__DEV__) return;
    const n = Math.max(1, Math.min(30, Number(days) || 1));
    const store = useAppStore.getState();
    useAppStore.setState(shiftStoredDates(store, n));
    store.checkAndUpdateStreak();
    // Yesterday's set is stale now: fetch the new day's words. Return to Home
    // straight away so the next deep link in a test isn't replaced later.
    store.fetchDailyWords();
    router.replace("/(tabs)");
  }, [days, router]);

  if (!__DEV__) return <Redirect href="/(tabs)" />;
  return null;
}
