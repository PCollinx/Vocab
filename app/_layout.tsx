/**
 * Root Layout
 * Wraps the entire app with providers
 */

import { useEffect, useEffectEvent, useRef } from 'react';
import { Stack, useRouter, useRootNavigationState } from 'expo-router';
import '../src/components/iconDefaults';
import { initSentry } from '../src/services/sentry';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { fontFiles } from '../src/constants/fonts';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../src/services/firebase';
import { startSync, stopSync } from '../src/services/userSync';
import { startReminderSync } from '../src/store/reminderSync';
import { startReviewPlanning } from '../src/store/reviewPlan';
import { preloadSounds } from '../src/utils/feedback';
import { registerBackgroundRefresh } from '../src/services/backgroundRefresh';
import { reminderId } from '../src/utils/reminderHistory';
import type { Notification } from 'expo-notifications';
import { useAppStore } from '../src/store/appStore';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { ErrorBoundary, GoalCelebration, ScreenErrorBoundary } from '../src/components';
import {
  getLastNotificationResponse,
  getNotificationPermissionStatus,
  setupNotificationHandlers,
} from '../src/services/notificationService';

initSentry();

function AppStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const router = useRouter();
  const cleanupNotifications = useRef<(() => void) | null>(null);
  // Nunito is the app's only typeface; hold the first frame until it loads
  // (on error, carry on with the system font rather than a blank screen).
  const [fontsLoaded, fontError] = useFonts(fontFiles);

  // The navigator isn't necessarily mounted the instant this layout is, so a
  // notification tap that fires early (e.g. a cold-start relaunch) can call
  // router.replace() before it's ready. Track readiness and defer until it is.
  const rootNavigationState = useRootNavigationState();
  const isNavReadyRef = useRef(false);
  useEffect(() => {
    isNavReadyRef.current = !!rootNavigationState?.key;
  }, [rootNavigationState]);

  const replaceWhenReady = (path: string) => {
    if (isNavReadyRef.current) {
      router.replace(path as any);
      return;
    }
    const interval = setInterval(() => {
      if (isNavReadyRef.current) {
        clearInterval(interval);
        router.replace(path as any);
      }
    }, 50);
  };

  // A reminder that went off, for the bell's history. Its id is the day and
  // time it went off, the same id the schedule-based log gives it.
  const logReminder = (notification: Notification) => {
    const data = notification.request.content.data as Record<string, string> | undefined;
    if (!data?.word) return;
    const at = new Date(notification.date);
    useAppStore.getState().addNotificationToHistory({
      id: reminderId(at),
      word: data.word,
      definition: data.definition ?? '',
      partOfSpeech: data.partOfSpeech || undefined,
      at: at.toISOString(),
    });
  };

  // A tapped reminder: log it and open Home on its word, once per tap.
  // An effect event: the mount-only effect below always calls the latest one.
  const handleReminderTap = useEffectEvent((notification: Notification) => {
    const run = () => {
      const data = notification.request.content.data as Record<string, string> | undefined;
      if (!data?.word) return;
      const tap = `${notification.request.identifier}@${notification.date}`;
      if (useAppStore.getState().lastHandledReminderTap === tap) return;
      logReminder(notification);
      useAppStore.setState({
        lastHandledReminderTap: tap,
        pendingNotification: {
          word: data.word,
          slotIndex: data.slotIndex != null ? Number(data.slotIndex) : null,
          dateKey: data.dateKey ?? null,
        },
      });
      replaceWhenReady('/(tabs)/');
    };
    if (useAppStore.persist.hasHydrated()) run();
    else useAppStore.persist.onFinishHydration(run);
  });

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      const current = useAppStore.getState();
      useAppStore.setState({
        isLoggedIn: !!user,
        ...(user && { isGuest: false }),
        userEmail: user?.email ?? current.userEmail,
        userName: user?.displayName ?? current.userName,
      });
      if (user) startSync(user.uid);
      else stopSync();
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    useAppStore.getState().loadUserData();

    try {
      // Reminders are offered once, in onboarding (or from Profile). Here we only
      // make sure the setting matches reality: if permission was revoked in
      // Settings, show reminders as off rather than silently never firing.
      // Wait for saved settings to load first, or they would overwrite the fix.
      const syncReminderSetting = () => getNotificationPermissionStatus().then(status => {
        if (status && status !== 'granted' && useAppStore.getState().reminderEnabled) {
          useAppStore.getState().setReminderEnabled(false);
        }
      }).catch(error => {
        if (__DEV__) console.error('Error checking notification permission status:', error);
      });
      // Then keep the week of reminders matched to the day's words.
      const onHydrated = () => {
        startReviewPlanning();
        preloadSounds();
        syncReminderSetting().finally(() => {
          startReminderSync();
          registerBackgroundRefresh();
        });
      };
      if (useAppStore.persist.hasHydrated()) onHydrated();
      else useAppStore.persist.onFinishHydration(onHydrated);

      cleanupNotifications.current = setupNotificationHandlers(
        (response) => {
          try {
            handleReminderTap(response.notification);
          } catch (error) {
            if (__DEV__) console.error('Error handling notification response:', error);
          }
        },
        (notification) => {
          try {
            logReminder(notification);
          } catch (error) {
            if (__DEV__) console.error('Error handling received notification:', error);
          }
        }
      );

      // Cold start: the app was closed and a reminder tap opened it. The tap
      // happened before the listener above existed, so ask for it; skip it if
      // it was already acted on (the last response stays around).
      (async () => {
        try {
          const lastResponse = await getLastNotificationResponse();
          if (lastResponse) handleReminderTap(lastResponse.notification);
        } catch (error) {
          if (__DEV__) console.error('Error handling cold-start notification:', error);
        }
      })();
    } catch (error) {
      if (__DEV__) console.error('Error setting up notifications:', error);
    }

    return () => {
      if (cleanupNotifications.current) {
        try {
          cleanupNotifications.current();
        } catch (error) {
          if (__DEV__) console.error('Error cleaning up notifications:', error);
        }
      }
    };
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <AppStatusBar />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'slide_from_right',
            }}
            // A screen that crashes shows the crash screen in its place, and
            // the rest of the app keeps working.
            screenLayout={({ children }) => <ScreenErrorBoundary>{children}</ScreenErrorBoundary>}
          >
            <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
            <Stack.Screen name="auth" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />

          </Stack>
          {/* Outside the stack so it can show over whichever screen is on top. */}
          <GoalCelebration />
        </ErrorBoundary>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
