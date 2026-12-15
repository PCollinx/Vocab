/**
 * Root Layout
 * Wraps the entire app with providers
 */

import { useEffect, useRef } from 'react';
import { Stack, useRouter, useRootNavigationState } from 'expo-router';
import { initSentry } from '../src/services/sentry';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { fontFiles } from '../src/constants/fonts';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../src/services/firebase';
import { startSync, stopSync } from '../src/services/userSync';
import { startReminderSync } from '../src/store/reminderSync';
import { registerBackgroundRefresh } from '../src/services/backgroundRefresh';
import { useAppStore } from '../src/store/appStore';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { ErrorBoundary, GoalCelebration, ScreenErrorBoundary } from '../src/components';
import {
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
  const { loadUserData, addNotificationToHistory } = useAppStore();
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
    loadUserData();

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
            const data = response.notification.request.content.data as Record<string, string>;
            if (data?.word) {
              addNotificationToHistory({
                id: response.notification.request.identifier,
                word: data.word,
                definition: data.definition ?? '',
              });
              useAppStore.setState({
                pendingNotification: {
                  word: data.word,
                  slotIndex: data.slotIndex != null ? Number(data.slotIndex) : null,
                  dateKey: data.dateKey ?? null,
                },
              });
              replaceWhenReady('/(tabs)/');
            }
          } catch (error) {
            if (__DEV__) console.error('Error handling notification response:', error);
          }
        },
        (notification) => {
          try {
            const data = notification.request.content.data as Record<string, string>;
            if (data?.word) {
              addNotificationToHistory({
                id: notification.request.identifier,
                word: data.word,
                definition: data.definition ?? '',
              });
            }
          } catch (error) {
            if (__DEV__) console.error('Error handling received notification:', error);
          }
        }
      );

      // Handle cold-start: app was killed and user tapped a notification to open it.
      // addNotificationResponseReceivedListener misses this case because the tap
      // happened before the listener was registered. getLastNotificationResponseAsync
      // retrieves it. We check notificationHistory to avoid re-navigating on normal
      // app opens where the old response is still cached by expo-notifications.
      (async () => {
        try {
          const Notifications = require('expo-notifications');
          const lastResponse = await Notifications.getLastNotificationResponseAsync();
          if (lastResponse) {
            const data = lastResponse.notification.request.content.data as Record<string, string>;
            const id = lastResponse.notification.request.identifier;
            if (data?.word) {
              const alreadyHandled = useAppStore.getState().notificationHistory.some(h => h.id === id);
              if (!alreadyHandled) {
                addNotificationToHistory({ id, word: data.word, definition: data.definition ?? '' });
                useAppStore.setState({
                  pendingNotification: {
                    word: data.word,
                    slotIndex: data.slotIndex != null ? Number(data.slotIndex) : null,
                    dateKey: data.dateKey ?? null,
                  },
                });
                replaceWhenReady('/(tabs)/');
              }
            }
          }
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
