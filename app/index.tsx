import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useAppStore } from '../src/store/appStore';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useTheme } from '../src/context/ThemeContext';

export default function Index() {
  const { colors } = useTheme();
  const { hasCompletedOnboarding, isLoggedIn, isGuest, isLoading } = useAppStore();

  // Auth/rehydration state can resolve within the very first render pass —
  // before the navigator has finished mounting this screen. Waiting for our
  // own mount effect guarantees the Redirect never fires ahead of it.
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setHasMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  if (!hasMounted || isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // No login wall: new and logged-out people start at Welcome, which offers
  // both "Get started" and "I already have an account".
  if (!isLoggedIn && !isGuest) return <Redirect href="/welcome" />;
  if (!hasCompletedOnboarding) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
