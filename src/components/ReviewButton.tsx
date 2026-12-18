/**
 * The review button (spaced repetition, option C): amber with the number of
 * words due, quiet white when you're caught up (still opens a practice quiz),
 * and a quick quiz before there are enough learned words. Home and Progress
 * both show it.
 */
import { Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Ledge } from "./Ledge";
import { Text } from "./Text";
import { neutralTone, tones } from "../constants/design";
import { useTheme } from "../context/ThemeContext";
import { useAppStore } from "../store/appStore";
import { localDateKey } from "../utils/date";
import { dueWords, nextReviewDay } from "../utils/spacedRepetition";

export function ReviewButton({ testID = "review-button" }: { testID?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const learnedWords = useAppStore((s) => s.learnedWords);
  const endQuiz = useAppStore((s) => s.endQuiz);

  const today = localDateKey();
  const due = dueWords(learnedWords, today).length;
  const next = due === 0 ? nextReviewDay(learnedWords, today) : null;
  const canReview = learnedWords.length >= 4;

  const caughtUp = canReview && due === 0;
  const tone = caughtUp ? neutralTone(colors) : tones.reward;
  const title = !canReview
    ? "Try a quick quiz"
    : due > 0
      ? `Review ${due} ${due === 1 ? "word" : "words"} due`
      : "All caught up";
  const meta = caughtUp
    ? next ? `next review ${next.inDays === 1 ? "tomorrow" : `in ${next.inDays} days`}` : "practise anyway"
    : `${canReview ? Math.min(learnedWords.length, 5) : 5} questions`; // a review asks about up to 5 learned words

  return (
    <Pressable
      onPress={() => {
        endQuiz(); // start fresh, even if another quiz was left open
        router.push("/quiz");
      }}
      accessibilityRole="button"
      accessibilityLabel={caughtUp ? `All caught up, ${meta}. Practise anyway` : `${title}, ${meta}`}
      testID={testID}
    >
      {({ pressed }) => (
        <Ledge tone={caughtUp ? "neutral" : "reward"} pressed={pressed} faceStyle={styles.face}>
          <Ionicons name={caughtUp ? "checkmark-circle" : "play"} size={18} color={caughtUp ? tones.success.face : tone.text} />
          <Text variant="plain" style={[styles.title, { color: tone.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Text variant="plain" style={[styles.meta, { color: caughtUp ? colors.textMuted : tone.text }]} numberOfLines={1}>
            {meta}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={caughtUp ? colors.textMuted : tone.text} />
        </Ledge>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  title: { flex: 1, fontSize: 16, fontWeight: "800" },
  meta: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
});
