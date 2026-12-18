/**
 * Welcome (design pass 2026-12-13, option A): no login wall. New people
 * start learning straight away; returning people log in from here.
 */
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import { useTheme } from "../src/context/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LedgeButton, Text } from "../src/components";
import { amber, blue } from "../src/constants";
import { heroText, radius } from "../src/constants/design";

const SAMPLE_WORDS = ["ephemeral", "laconic", "candid"];

export default function WelcomeScreen() {
  const router = useRouter();
  const { isDark } = useTheme();
  // Light text on the blue screen only while it's in front; the screens
  // pushed on top go back to the theme's style.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("light");
      return () => setStatusBarStyle(isDark ? "light" : "dark");
    }, [isDark]),
  );
  const insets = useSafeAreaInsets();
  const [rise] = useState(() => new Animated.Value(0));

  // The logo pops in, then the words float up after it.
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return rise.setValue(1);
      Animated.timing(rise, { toValue: 1, duration: 600, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
    });
  }, [rise]);

  const logoStyle = {
    opacity: rise,
    transform: [{ scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
  };
  const textStyle = {
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.middle}>
        <Animated.View style={[styles.logoLedge, logoStyle]}>
          <View style={styles.logo}>
            <Text variant="plain" style={styles.logoMark}>W</Text>
          </View>
        </Animated.View>
        <Animated.View style={[styles.copy, textStyle]}>
          <Text variant="plain" style={styles.name} accessibilityRole="header">WordWise</Text>
          <Text variant="plain" style={styles.tagline}>
            A few new words a day, and a quiz that makes them stick.
          </Text>
          <View style={styles.samples} accessible accessibilityLabel={`Words like ${SAMPLE_WORDS.join(", ")}`}>
            {SAMPLE_WORDS.map((w, i) => (
              <View key={w} style={[styles.sample, i === SAMPLE_WORDS.length - 1 && styles.sampleReward]}>
                <Text variant="plain" style={[styles.sampleText, i === SAMPLE_WORDS.length - 1 && styles.sampleRewardText]}>
                  {w}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </View>

      <View style={styles.actions}>
        <LedgeButton title="Get started" tone="reward" onPress={() => router.push("/onboarding")} testID="welcome-start" />
        <Pressable
          onPress={() => router.push({ pathname: "/auth", params: { mode: "login" } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          testID="welcome-login"
        >
          <Text variant="plain" style={styles.secondaryText}>I already have an account</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: blue[600], paddingHorizontal: 16 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 22 },
  logoLedge: { borderRadius: 28, paddingBottom: 6, backgroundColor: blue[200] },
  logo: { width: 92, height: 92, borderRadius: 28, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  logoMark: { color: blue[600], fontSize: 48, lineHeight: 56, fontWeight: "900" },
  copy: { alignItems: "center", gap: 12 },
  name: { color: "#FFFFFF", fontSize: 38, lineHeight: 44, fontWeight: "900", letterSpacing: -0.5 },
  tagline: { color: heroText.muted, fontSize: 18, lineHeight: 25, fontWeight: "700", textAlign: "center", maxWidth: 290 },
  samples: { flexDirection: "row", gap: 8, marginTop: 6 },
  sample: { backgroundColor: heroText.chip, borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 6 },
  sampleText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  sampleReward: { backgroundColor: amber[50] },
  sampleRewardText: { color: amber[800] },
  actions: { gap: 6 },
  secondary: { height: 52, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  pressed: { opacity: 0.7 },
});
