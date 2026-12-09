import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Dimensions, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { GoalRing } from "./GoalRing";
import { WeekDots } from "./WeekDots";
import { amber, blue, green, coral, spacing, borderRadius } from "../constants";
import { useAppStore } from "../store/appStore";
import { localDateKey } from "../utils/date";
import { countsByDay } from "../utils/progressStats";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");
const CONFETTI_COLORS = [amber[100], green[200], coral[200], blue[100], "#FFFFFF"];
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  left: ((i * 37) % 100) / 100 * SCREEN_W,
  delay: (i % 6) * 120,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  tall: i % 2 === 0,
}));

/** A full-screen cheer the first time today's count reaches the daily goal. */
export function GoalCelebration() {
  const router = useRouter();
  const {
    learnedWords, dailyGoal, currentStreak, goalCelebratedDate, markGoalCelebrated, hasCompletedOnboarding,
  } = useAppStore();

  const todayKey = localDateKey();
  const goal = Math.max(1, dailyGoal);
  const counts = useMemo(() => countsByDay(learnedWords), [learnedWords]);
  const todayCount = counts.get(todayKey) ?? 0;
  const visible = hasCompletedOnboarding && todayCount >= goal && goalCelebratedDate !== todayKey;

  const fall = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    if (!visible) return;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    fall.setValue(0);
    pop.setValue(0);
    Animated.parallel([
      Animated.timing(fall, { toValue: 1, duration: 2600, useNativeDriver: true }),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }),
    ]).start();
  }, [visible, fall, pop]);

  const close = (quiz: boolean) => {
    markGoalCelebrated();
    if (quiz) router.push("/quiz?scope=today");
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={() => close(false)} statusBarTranslucent>
      <View style={styles.screen}>
        <StatusBar style="light" />
        {!reduceMotion &&
          CONFETTI.map((c, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={[
                styles.confetti,
                { left: c.left, backgroundColor: c.color, height: c.tall ? 16 : 9 },
                {
                  transform: [
                    { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-40 - c.delay, SCREEN_H * 0.75] }) },
                    { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${i % 2 ? 540 : -540}deg`] }) },
                  ],
                  opacity: fall.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
                },
              ]}
            />
          ))}

        <SafeAreaView style={styles.safe}>
          <View style={styles.body}>
            <Animated.View style={{ transform: [{ scale: reduceMotion ? 1 : pop }] }}>
              <GoalRing
                progress={1}
                size={170}
                strokeWidth={16}
                color="#FFFFFF"
                trackColor="rgba(255,255,255,0.22)"
                accessibilityLabel={`${todayCount} of ${goal} words today, goal met`}
              >
                <Ionicons name="checkmark" size={52} color="#FFFFFF" />
                <Text style={styles.ringValue}>{todayCount}/{goal}</Text>
              </GoalRing>
            </Animated.View>

            <Text style={styles.title} accessibilityRole="header">Goal smashed!</Text>
            {currentStreak > 0 && (
              <View style={styles.streak}>
                <Ionicons name="flame" size={20} color={amber[100]} />
                <Text style={styles.streakText}>{currentStreak}-day streak</Text>
              </View>
            )}
            <View style={styles.week}>
              <WeekDots counts={counts} goal={goal} />
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={() => close(true)}
              style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
              accessibilityRole="button"
              testID="celebration-quiz"
            >
              <Text style={styles.primaryText}>Quiz me on today’s words</Text>
            </Pressable>
            <Pressable onPress={() => close(false)} style={styles.secondary} accessibilityRole="button" testID="celebration-close">
              <Text style={styles.secondaryText}>Keep learning</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: blue[600], overflow: "hidden" },
  confetti: { position: "absolute", top: 0, width: 9, borderRadius: 2 },
  safe: { flex: 1, paddingHorizontal: spacing[5] },
  body: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing[4] },
  ringValue: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  title: { color: "#FFFFFF", fontSize: 34, lineHeight: 42, fontWeight: "800", marginTop: spacing[2] },
  streak: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  streakText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  week: { alignSelf: "stretch", marginTop: spacing[2] },
  actions: { gap: spacing[2], paddingBottom: spacing[4] },
  primary: {
    backgroundColor: "#FFFFFF",
    borderRadius: borderRadius.xl,
    paddingVertical: spacing[4],
    alignItems: "center",
    marginBottom: 4,
    shadowColor: blue[800],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  pressed: { transform: [{ translateY: 3 }], shadowOffset: { width: 0, height: 1 } },
  primaryText: { color: blue[600], fontSize: 17, fontWeight: "800" },
  secondary: { paddingVertical: spacing[3], alignItems: "center" },
  secondaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
