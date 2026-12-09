import { useState } from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import LottieView from "lottie-react-native";
import { Text, Button } from "../src/components";
import { spacing, borderRadius, blue } from "../src/constants";
import { useTheme } from "../src/context/ThemeContext";
import { useAppStore } from "../src/store/appStore";
import { requestNotificationPermission } from "../src/services/notificationService";

const GOAL_OPTIONS = [3, 5, 7, 10];

const REMINDER_OPTIONS = [
  { time: "08:00", label: "Morning", display: "8:00 AM" },
  { time: "12:30", label: "Lunch", display: "12:30 PM" },
  { time: "19:00", label: "Evening", display: "7:00 PM" },
];

const slides = [
  {
    id: 1,
    title: "Daily words.",
    highlight: "Lifelong impact!",
    subtitle: "Your daily dose of vocabulary.",
    type: "info",
  },
  {
    id: 2,
    title: "Make every day",
    highlight: "a learning journey",
    subtitle: "An engaging way to master new words and expand your knowledge.",
    type: "info",
  },
  {
    id: 3,
    title: "Track your",
    highlight: "progress!",
    subtitle: "Build streaks, earn achievements, and watch yourself grow.",
    type: "info",
  },
  {
    id: 4,
    title: "Set your",
    highlight: "daily goal!",
    subtitle: "How many words would you like to learn each day?",
    type: "goal",
  },
  {
    id: 5,
    title: "When should your",
    highlight: "words arrive?",
    subtitle: "Pick when your word reminders start each day.",
    type: "reminder",
  },
];

const LOTTIE_SOURCES = [
  require("../assets/learning.json"),
  require("../assets/book.json"),
  require("../assets/progress.json"),
  require("../assets/Trophy.json"),
];

export default function OnboardingScreen() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedGoal, setSelectedGoal] = useState(5);
  const [reminder, setReminder] = useState(REMINDER_OPTIONS[0]);
  const [finishing, setFinishing] = useState(false);
  const router = useRouter();
  const { colors } = useTheme();
  const {
    completeOnboarding,
    setDailyGoal,
    setReminderEnabled,
    setReminderTime,
  } = useAppStore();

  const slide = slides[currentSlide];
  const isLastSlide = currentSlide === slides.length - 1;

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
    } else {
      handleComplete(true);
    }
  };

  // The only place WordWise asks for notifications unprompted: once, here.
  // "Not now" is final; reminders can be turned on later from Profile.
  const handleComplete = async (wantsReminders: boolean) => {
    setFinishing(true);
    setDailyGoal(selectedGoal);
    if (wantsReminders) {
      setReminderTime(reminder.time);
      setReminderEnabled(await requestNotificationPermission());
    }
    await completeOnboarding();
    router.replace("/(tabs)");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Section with Illustration */}
      <View
        style={[
          styles.illustrationContainer,
          { backgroundColor: colors.background },
        ]}
      >
        {slide.type === "reminder" ? (
          <View style={styles.bell}>
            <Ionicons name="notifications" size={64} color="#FFFFFF" />
          </View>
        ) : (
          <LottieView
            source={LOTTIE_SOURCES[currentSlide]}
            autoPlay
            loop
            style={styles.lottie}
          />
        )}
      </View>

      {/* Bottom Section with Content — always primary blue */}
      <View style={styles.contentContainer}>
        <View style={styles.brandContainer}>
          <Ionicons name="book-outline" size={18} color={colors.white} />
          <Text variant="label" color="white">
            WordWise
          </Text>
        </View>

        <View style={styles.titleContainer}>
          <Text variant="h1" color="white" center>
            {slide.title}
          </Text>
          <Text
            variant="h1"
            style={[styles.highlight, { color: colors.streak }]}
            center
          >
            {slide.highlight}
          </Text>
        </View>

        <Text variant="body" style={styles.subtitle} center>
          {slide.subtitle}
        </Text>

        {slide.type === "goal" && (
          <View style={styles.goalGrid}>
            {GOAL_OPTIONS.map((goal) => {
              const active = goal === selectedGoal;
              return (
                <TouchableOpacity
                  key={goal}
                  style={[styles.goalOption, active && styles.optionActive]}
                  onPress={() => setSelectedGoal(goal)}
                  activeOpacity={0.75}
                >
                  <Text
                    variant="h2"
                    style={[
                      styles.goalNumber,
                      active && styles.optionActiveText,
                    ]}
                  >
                    {goal}
                  </Text>
                  <Text
                    variant="caption"
                    style={[
                      styles.goalLabel,
                      active && styles.optionActiveText,
                    ]}
                  >
                    words/day
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {slide.type === "reminder" && (
          <View style={styles.reminderRow} accessibilityRole="radiogroup">
            {REMINDER_OPTIONS.map((option) => {
              const active = option.time === reminder.time;
              return (
                <TouchableOpacity
                  key={option.time}
                  style={[styles.reminderOption, active && styles.optionActive]}
                  onPress={() => setReminder(option)}
                  activeOpacity={0.75}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`${option.label}, ${option.display}`}
                >
                  <Text
                    variant="label"
                    style={[
                      styles.reminderLabel,
                      active && styles.optionActiveText,
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text
                    variant="caption"
                    style={[
                      styles.reminderTime,
                      active && styles.optionActiveText,
                    ]}
                  >
                    {option.display}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={styles.pagination}>
          {slides.map((_, index) => (
            <View
              key={index}
              style={[styles.dot, index === currentSlide && styles.dotActive]}
            />
          ))}
        </View>

        <View style={styles.buttonContainer}>
          <Button
            title={isLastSlide ? `Remind me at ${reminder.display}` : "Next"}
            onPress={handleNext}
            loading={finishing}
            variant="secondary"
            fullWidth
            style={styles.button}
          />
          {isLastSlide && (
            <TouchableOpacity
              onPress={() => handleComplete(false)}
              disabled={finishing}
              style={styles.notNow}
              accessibilityRole="button"
            >
              <Text variant="body" color="white" style={styles.notNowText}>
                Not now
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  illustrationContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  lottie: { width: 260, height: 260 },
  bell: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: blue[600],
    alignItems: "center",
    justifyContent: "center",
    shadowColor: blue[800],
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  contentContainer: {
    backgroundColor: "#378ADD", // always primary blue — consistent onboarding feel
    borderTopLeftRadius: borderRadius["3xl"],
    borderTopRightRadius: borderRadius["3xl"],
    paddingHorizontal: spacing[6],
    paddingTop: spacing[6],
    paddingBottom: spacing[10],
  },
  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  titleContainer: { marginBottom: spacing[4] },
  highlight: { fontWeight: "800" },
  subtitle: { color: "rgba(255,255,255,0.8)", marginBottom: spacing[5] },
  goalGrid: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing[3],
    marginBottom: spacing[5],
  },
  goalOption: {
    width: 68,
    height: 72,
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[1],
  },
  optionActive: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  optionActiveText: { color: blue[600] },
  goalNumber: { color: "#FFFFFF", fontWeight: "800" },
  goalLabel: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 9,
    textAlign: "center",
  },
  reminderRow: {
    flexDirection: "row",
    gap: spacing[3],
    marginBottom: spacing[5],
  },
  reminderOption: {
    flex: 1,
    height: 72,
    borderRadius: borderRadius.xl,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing[1],
  },
  reminderLabel: { color: "#FFFFFF", fontWeight: "800" },
  reminderTime: { color: "rgba(255,255,255,0.8)" },
  notNow: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing[2],
  },
  notNowText: { fontWeight: "700" },
  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing[2],
    marginBottom: spacing[6],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  dotActive: { width: 24, backgroundColor: "#FFFFFF" },
  buttonContainer: { paddingHorizontal: spacing[4] },
  button: { backgroundColor: "#FFFFFF" },
});
