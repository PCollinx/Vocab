import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text } from './Text';
import { LedgeButton } from './Ledge';
import { useTheme } from '../context/ThemeContext';
import { Sentry } from '../services/sentry';

interface Props {
  children: React.ReactNode;
  /** Takes the person somewhere safe before the boundary shows its children again. */
  onRecover?: () => void;
  /** Button label for the way back. */
  recoverLabel?: string;
}

interface State {
  error: Error | null;
}

/**
 * Catches a crash while rendering, reports it to Sentry, and shows a calm way
 * back instead of a blank app. Each screen gets one (ScreenErrorBoundary)
 * whose way back is Home, since showing the crashed screen again would
 * usually just crash again; the root one only retries.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack ?? '' } } });
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    const { onRecover, recoverLabel = 'Try again' } = this.props;
    return (
      <CrashScreen
        message={this.state.error.message}
        label={recoverLabel}
        onPress={() => {
          onRecover?.();
          this.reset();
        }}
      />
    );
  }
}

/** A screen's own boundary: its way back is Home, inside the navigator. */
export function ScreenErrorBoundary({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <ErrorBoundary onRecover={() => router.replace('/(tabs)')} recoverLabel="Back to today’s words">
      {children}
    </ErrorBoundary>
  );
}

function CrashScreen({ message, label, onPress }: { message: string; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Ionicons name="bandage-outline" size={56} color={colors.primary} />
      <Text variant="plain" style={[styles.title, { color: colors.textHeading }]} accessibilityRole="header">
        Something went wrong
      </Text>
      <Text variant="plain" style={[styles.body, { color: colors.textBody }]}>
        This screen hit a snag. Your words and progress are safe.
      </Text>
      {__DEV__ && (
        <Text variant="plain" style={[styles.debug, { color: colors.textBody, borderColor: colors.border }]} numberOfLines={4}>
          {message}
        </Text>
      )}
      <LedgeButton title={label} onPress={onPress} style={styles.button} testID="crash-retry" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 320 },
  debug: { fontSize: 13, borderWidth: 1, borderRadius: 12, padding: 12, alignSelf: 'stretch' },
  button: { marginTop: 12, alignSelf: 'stretch' },
});
