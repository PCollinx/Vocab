/**
 * Memory strength pieces (spaced repetition, option C): the bar meter shown
 * beside a word, the Memory card on Progress, and the strength line on the
 * word page.
 */
import { StyleSheet, View } from "react-native";
import { Text } from "./Text";
import { amber, blue, green } from "../constants";
import { radius } from "../constants/design";
import { useTheme } from "../context/ThemeContext";
import type { WordProgress } from "../types";
import {
  daysUntilReview,
  Strength,
  strengthBars,
  strengthCounts,
  strengthOf,
  STRENGTHS,
} from "../utils/spacedRepetition";

/** Colour for each strength, in the Memory card's bar and key. */
function useStrengthColors(): Record<Strength, string> {
  const { isDark } = useTheme();
  return {
    New: blue[200],
    Learning: amber[200],
    Strong: green[200],
    Mastered: isDark ? green[400] : green[600],
  };
}

/** Four rising bars, filled up to the word's strength. Decorative: callers say the strength in words. */
export function StrengthBars({ word, size = "small" }: { word: WordProgress; size?: "small" | "large" }) {
  const { colors, isDark } = useTheme();
  const filled = strengthBars(word);
  const big = size === "large";
  return (
    <View style={[styles.bars, { gap: big ? 4 : 3 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            width: big ? 10 : 6,
            height: (big ? 12 : 8) + i * (big ? 6 : 3),
            borderRadius: big ? 3 : 2,
            backgroundColor: i < filled ? (isDark ? green[400] : green[600]) : colors.border,
          }}
        />
      ))}
    </View>
  );
}

const STRENGTH_TITLES: Record<Strength, string> = {
  New: "Just learned",
  Learning: "Still learning",
  Strong: "Strong in memory",
  Mastered: "Mastered",
};

/** "Strong in memory · next review in 5 days" for a learned word. */
export function strengthLine(word: WordProgress) {
  const d = daysUntilReview(word);
  const when = d <= 0 ? "review due today" : d === 1 ? "next review tomorrow" : `next review in ${d} days`;
  return { title: STRENGTH_TITLES[strengthOf(word)], detail: when };
}

/** Progress: how many words sit at each strength. */
export function MemoryCard({ learned }: { learned: WordProgress[] }) {
  const { colors } = useTheme();
  const strengthColors = useStrengthColors();
  const counts = strengthCounts(learned);
  const total = learned.length;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]} testID="memory-card">
      <View style={styles.head}>
        <Text variant="plain" style={[styles.total, { color: colors.textHeading }]}>
          {total} {total === 1 ? "word" : "words"} in memory
        </Text>
        {counts.Mastered > 0 && (
          <Text variant="plain" style={[styles.headMeta, { color: colors.textBody }]}>{counts.Mastered} mastered</Text>
        )}
      </View>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {STRENGTHS.filter((s) => counts[s] > 0).map((s) => (
          <View key={s} style={{ flex: counts[s], backgroundColor: strengthColors[s] }} />
        ))}
      </View>
      <View style={styles.key}>
        {STRENGTHS.map((s) => (
          <View key={s} style={styles.keyItem} accessible accessibilityLabel={`${s}: ${counts[s]}`}>
            <View style={[styles.swatch, { backgroundColor: strengthColors[s] }]} />
            <Text variant="plain" style={[styles.keyLabel, { color: colors.textBody }]} numberOfLines={1}>{s}</Text>
            <Text variant="plain" style={[styles.keyCount, { color: colors.textHeading }]}>{counts[s]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: "row", alignItems: "flex-end" },
  card: { borderRadius: radius.card, padding: 16, gap: 12 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" },
  total: { flex: 1, fontSize: 20, lineHeight: 26, fontWeight: "900" },
  headMeta: { fontSize: 14, fontWeight: "700" },
  bar: { flexDirection: "row", height: 14, borderRadius: 7, overflow: "hidden", gap: 2 },
  key: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  keyItem: { width: "50%", flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 12 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  keyLabel: { flex: 1, fontSize: 15, fontWeight: "700" },
  keyCount: { fontSize: 15, fontWeight: "900" },
});
