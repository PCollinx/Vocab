/**
 * Onboarding (design pass 2026-12-13, option A): learn a real word first,
 * then set the daily goal and reminder on one page, then (only for people
 * who aren't signed in yet) offer to save progress. Steps slide in; the
 * layout of each step is fixed, so nothing jumps between them.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as AppleAuthentication from "expo-apple-authentication";
import {
  Chip, HeroCard, Ledge, LedgeButton, RoundButton, SectionLabel, SpeakerButton, Text,
} from "../src/components";
import { amber } from "../src/constants";
import { headwordSize, ledge, radius, tones, type } from "../src/constants/design";
import { useTheme } from "../src/context/ThemeContext";
import { useAppStore } from "../src/store/appStore";
import { getFallbackWord } from "../src/data/fallbackWords";
import { requestNotificationPermission } from "../src/services/notificationService";
import { useSocialSignIn } from "../src/services/socialAuth";
import { feedback } from "../src/utils/feedback";

const FIRST_WORD = "resilient"; // bundled, so step one works offline

const GOALS = [
  { value: 3, label: "Easy going" },
  { value: 5, label: "Steady" },
  { value: 7, label: "Keen" },
  { value: 10, label: "Intense" },
];

const REMINDERS = [
  { time: "08:00", label: "Morning", display: "8:00 AM", icon: "sunny" as const },
  { time: "12:30", label: "Lunch", display: "12:30 PM", icon: "partly-sunny" as const },
  { time: "19:00", label: "Evening", display: "7:00 PM", icon: "moon" as const },
];

type Step = "word" | "setup" | "save";

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const {
    isLoggedIn, completeOnboarding, continueAsGuest, setDailyGoal, setReminderEnabled, setReminderTime,
    markWordLearned, totalWordsLearned,
  } = useAppStore();
  const social = useSocialSignIn();

  const steps: Step[] = isLoggedIn ? ["word", "setup"] : ["word", "setup", "save"];
  const [index, setIndex] = useState(0);
  const step = steps[Math.min(index, steps.length - 1)];
  const [goal, setGoal] = useState(5);
  const [reminder, setReminder] = useState(REMINDERS[0]);
  const [busy, setBusy] = useState(false);
  const word = useMemo(() => getFallbackWord(FIRST_WORD)!, []);

  // Each step slides in from the side it comes from.
  const enter = useRef(new Animated.Value(1)).current;
  const [direction, setDirection] = useState(1);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return enter.setValue(1);
      enter.setValue(0);
      Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  }, [index, enter]);

  const go = (to: number) => {
    setDirection(to > index ? 1 : -1);
    setIndex(to);
  };

  const back = () => {
    if (index > 0) return go(index - 1);
    if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  };

  const finish = async (asGuest: boolean) => {
    if (asGuest) continueAsGuest();
    await completeOnboarding();
    router.replace("/(tabs)");
  };

  const learnFirstWord = () => {
    feedback.learn();
    markWordLearned(word.word);
    go(1);
  };

  // The only place WordWise asks for notifications unprompted: once, here.
  const saveSetup = async (wantsReminder: boolean) => {
    setBusy(true);
    setDailyGoal(goal);
    if (wantsReminder) {
      setReminderTime(reminder.time);
      setReminderEnabled(await requestNotificationPermission());
    }
    setBusy(false);
    if (isLoggedIn) return finish(false);
    go(2);
  };

  const viaSocial = async (signIn: () => Promise<boolean>) => {
    if (await signIn()) finish(false);
  };

  const slide = {
    opacity: enter,
    transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [36 * direction, 0] }) }],
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
      {/* Back and how far along you are */}
      <View style={styles.header}>
        <RoundButton icon="chevron-back" label="Back" onPress={back} />
        <View style={styles.steps} accessible accessibilityLabel={`Step ${index + 1} of ${steps.length}`}>
          {steps.map((s, i) => (
            <View key={s} style={[styles.stepBar, { backgroundColor: i <= index ? tones.action.face : colors.border }]} />
          ))}
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Animated.View style={[styles.flex, slide]}>
        {step === "word" && (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <StepTitle title="Here’s your first word" sub="Read it, hear it, and tap below when it’s yours." />
              <HeroCard style={styles.heroFace}>
                <View style={styles.heroTop}>
                  <View style={styles.flex}>
                    <Text variant="plain" style={[type.headword, styles.white, headwordSize(word.word)]} maxFontSizeMultiplier={1} numberOfLines={1} accessibilityRole="header">
                      {word.word}
                    </Text>
                    <Text variant="plain" style={[styles.ipa, styles.white]}>{word.pronunciation}</Text>
                  </View>
                  <SpeakerButton word={word.word} />
                </View>
                <View style={styles.chips}>
                  <Chip label={word.partOfSpeech} tone="onHero" />
                  <Chip label={word.difficulty} tone="difficulty" />
                </View>
              </HeroCard>
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <SectionLabel>Meaning</SectionLabel>
                <Text variant="plain" style={[type.definition, { color: colors.textHeading }]}>{word.definition}</Text>
                {!!word.example && (
                  <Text variant="plain" style={[styles.example, { color: colors.textBody }]}>“{word.example}”</Text>
                )}
              </View>
            </ScrollView>
            <Footer insets={insets.bottom}>
              <LedgeButton title="I know this word" icon="checkmark" tone="success" onPress={learnFirstWord} testID="onboarding-learn" />
            </Footer>
          </View>
        )}

        {step === "setup" && (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <StepTitle title="Set up your day" sub="Both can change later in Profile." />
              <SectionLabel>Daily goal</SectionLabel>
              <View style={styles.goals} accessibilityRole="radiogroup">
                {GOALS.map((g) => (
                  <Choice
                    key={g.value}
                    selected={goal === g.value}
                    onPress={() => setGoal(g.value)}
                    label={`${g.value} words a day, ${g.label}`}
                    style={styles.goal}
                    faceStyle={styles.goalFace}
                  >
                    {(ink) => (
                      <>
                        <Text variant="plain" style={[styles.goalNumber, { color: ink }]}>{g.value}</Text>
                        <Text variant="plain" style={[styles.goalLabel, { color: ink }]}>a day</Text>
                      </>
                    )}
                  </Choice>
                ))}
              </View>
              <Text variant="plain" style={[styles.goalHint, { color: colors.textBody }]}>
                {GOALS.find((g) => g.value === goal)?.label}: {goal} new words every day
              </Text>

              <View style={styles.sectionGap}>
                <SectionLabel>Daily reminder</SectionLabel>
              </View>
              <View style={styles.reminders} accessibilityRole="radiogroup">
                {REMINDERS.map((r) => (
                  <Choice
                    key={r.time}
                    selected={reminder.time === r.time}
                    onPress={() => setReminder(r)}
                    label={`${r.label}, ${r.display}`}
                    faceStyle={styles.reminderFace}
                  >
                    {(ink, selected) => (
                      <>
                        <View style={[styles.reminderIcon, { backgroundColor: colors.streakLight }]}>
                          <Ionicons name={r.icon} size={19} color={amber[400]} />
                        </View>
                        <Text variant="plain" style={[styles.reminderLabel, { color: ink }]}>{r.label}</Text>
                        <Text variant="plain" style={[styles.reminderTime, { color: selected ? ink : colors.textBody }]}>{r.display}</Text>
                        <View style={[styles.radio, { borderColor: selected ? tones.action.face : colors.border, backgroundColor: selected ? tones.action.face : "transparent" }]}>
                          {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                        </View>
                      </>
                    )}
                  </Choice>
                ))}
              </View>
            </ScrollView>
            <Footer insets={insets.bottom}>
              <LedgeButton title={`Remind me at ${reminder.display}`} onPress={() => saveSetup(true)} disabled={busy} testID="onboarding-continue" />
              <Pressable onPress={() => saveSetup(false)} disabled={busy} accessibilityRole="button" style={styles.ghost} testID="onboarding-skip-reminders">
                <Text variant="plain" style={[styles.ghostText, { color: colors.primaryLightText }]}>Skip reminders</Text>
              </Pressable>
            </Footer>
          </View>
        )}

        {step === "save" && (
          <View style={styles.flex}>
            <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
              <HeroCard style={[styles.heroFace, styles.saveHero]}>
                <Ledge tone="success" depth={ledge.button} borderRadius={28} faceStyle={styles.saveTick}>
                  <Ionicons name="checkmark" size={28} color="#FFFFFF" />
                </Ledge>
                <View style={styles.flex}>
                  <Text variant="plain" style={[type.cardTitle, styles.white]}>
                    {totalWordsLearned} {totalWordsLearned === 1 ? "word" : "words"} learned
                  </Text>
                  <Text variant="plain" style={styles.heroSub}>Your streak starts today.</Text>
                </View>
              </HeroCard>
              <StepTitle title="Save your progress" sub="Create a free account so your words and streak are backed up." />
              {!!social.error && (
                <View style={[styles.error, { backgroundColor: colors.wrongLight }]}>
                  <Ionicons name="alert-circle" size={18} color={colors.wrongLightText} />
                  <Text variant="plain" style={[styles.errorText, { color: colors.wrongLightText }]}>{social.error}</Text>
                </View>
              )}
              <View style={styles.socials}>
                {social.appleAvailable && (
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                    cornerRadius={radius.button}
                    style={styles.apple}
                    onPress={() => viaSocial(social.signInWithApple)}
                  />
                )}
                <LedgeButton title="Continue with Google" icon="logo-google" tone="neutral" onPress={() => viaSocial(social.signInWithGoogle)} disabled={social.googleLoading} />
                <LedgeButton
                  title="Continue with email"
                  icon="mail"
                  tone="neutral"
                  onPress={() => router.push({ pathname: "/auth", params: { mode: "signup", from: "onboarding" } })}
                  testID="onboarding-email"
                />
              </View>
            </ScrollView>
            <Footer insets={insets.bottom}>
              <Pressable onPress={() => finish(true)} accessibilityRole="button" style={styles.ghost} testID="onboarding-later">
                <Text variant="plain" style={[styles.ghostText, { color: colors.primaryLightText }]}>Maybe later</Text>
              </Pressable>
            </Footer>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

function StepTitle({ title, sub }: { title: string; sub: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.title}>
      <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} accessibilityRole="header">{title}</Text>
      <Text variant="plain" style={[styles.sub, { color: colors.textBody }]}>{sub}</Text>
    </View>
  );
}

function Footer({ insets, children }: { insets: number; children: React.ReactNode }) {
  return <View style={[styles.footer, { paddingBottom: insets + 16 }]}>{children}</View>;
}

/** A raised, selectable tile: blue face and border when chosen. */
function Choice({
  selected, onPress, label, style, faceStyle, children,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
  style?: object;
  faceStyle?: object;
  children: (ink: string, selected: boolean) => React.ReactNode;
}) {
  const { colors } = useTheme();
  const ink = selected ? colors.primaryLightText : colors.textHeading;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={style}
    >
      {({ pressed }) => (
        <View style={[styles.choiceLedge, { backgroundColor: selected ? tones.action.face : colors.border, paddingBottom: pressed ? 1 : ledge.button, marginTop: pressed ? ledge.button - 1 : 0 }]}>
          <View style={[styles.choiceFace, faceStyle, { backgroundColor: selected ? colors.primaryLight : colors.surface, borderColor: selected ? tones.action.face : "transparent" }]}>
            {children(ink, selected)}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  white: { color: "#FFFFFF" },

  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  steps: { flex: 1, flexDirection: "row", gap: 6 },
  stepBar: { flex: 1, height: 10, borderRadius: 5 },
  headerSpacer: { width: 44 },

  body: { paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  title: { gap: 4, marginBottom: 4 },
  sub: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  footer: { paddingHorizontal: 16, paddingTop: 8, gap: 4 },
  ghost: { height: 52, alignItems: "center", justifyContent: "center" },
  ghostText: { fontSize: 17, fontWeight: "800" },

  heroFace: { padding: 20, gap: 10 },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  ipa: { fontSize: 17, marginTop: 2 },
  chips: { flexDirection: "row", gap: 8 },
  card: { borderRadius: radius.card, padding: 18, gap: 8 },
  example: { fontSize: 15, lineHeight: 21, fontStyle: "italic" },

  choiceLedge: { borderRadius: radius.button },
  choiceFace: { borderRadius: radius.button, borderWidth: 2.5 },
  goals: { flexDirection: "row", gap: 10, marginTop: -6 },
  goal: { flex: 1 },
  goalFace: { height: 76, alignItems: "center", justifyContent: "center" },
  goalNumber: { fontSize: 28, lineHeight: 32, fontWeight: "900" },
  goalLabel: { fontSize: 12, fontWeight: "800" },
  goalHint: { fontSize: 14, fontWeight: "700", textAlign: "center" },
  sectionGap: { marginTop: 6 },
  reminders: { gap: 10, marginTop: -6 },
  reminderFace: { height: 64, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14 },
  reminderIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  reminderLabel: { flex: 1, fontSize: 17, fontWeight: "800" },
  reminderTime: { fontSize: 15, fontWeight: "800" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },

  saveHero: { flexDirection: "row", alignItems: "center", gap: 14 },
  saveTick: { width: 56, height: 52, alignItems: "center", justifyContent: "center" },
  heroSub: { color: "rgba(255,255,255,0.88)", fontSize: 15, lineHeight: 21 },
  socials: { gap: 12 },
  apple: { height: 56, width: "100%" },
  error: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.tile },
  errorText: { flex: 1, fontSize: 15, fontWeight: "700" },
});
