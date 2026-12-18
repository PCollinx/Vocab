/**
 * Progress (design pass 2026-12-13, option A): today's goal and this week in
 * the hero, three tiles that each say something new, the month against the
 * goal, and the words you've learned, newest first, each opening its page.
 * Memory (spaced repetition, 2026-12-18, option C): words by strength, the
 * review button, and the words that come back soonest.
 */
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Chip, Container, GoalRing, HeroCard, Ledge, SectionLabel, Text, WeekDots } from "../../src/components";
import { amber, blue, green } from "../../src/constants";
import { heroText, ledge, radius, type } from "../../src/constants/design";
import { useTheme } from "../../src/context/ThemeContext";
import { useAppStore } from "../../src/store/appStore";
import { MemoryCard, StrengthBars } from "../../src/components/Memory";
import { ReviewButton } from "../../src/components/ReviewButton";
import { localDateKey } from "../../src/utils/date";
import { fadingSoonest, reviewLabel, strengthOf } from "../../src/utils/spacedRepetition";
import {
  countsByDay,
  currentWeekKeys,
  dayStatus,
  goalDays,
  goalHeadline,
  learnedDayLabel,
  monthCells,
  recentlyLearned,
} from "../../src/utils/progressStats";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const RECENT = 5;
const FADING = 4;
const CELL = 36;

type IconName = keyof typeof Ionicons.glyphMap;

function StatTile({ icon, iconColor, tint, value, label }: {
  icon: IconName;
  iconColor: string;
  tint: string;
  value: number;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <Ledge
      tone="neutral"
      depth={ledge.small}
      borderRadius={radius.tile}
      style={styles.tile}
      faceStyle={styles.tileFace}
    >
      <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.tileInner}>
        <View style={[styles.tileIcon, { backgroundColor: tint }]}>
          <Ionicons name={icon} size={17} color={iconColor} />
        </View>
        <Text variant="plain" style={[styles.tileValue, { color: colors.textHeading }]}>{value}</Text>
        <Text variant="plain" style={[styles.tileLabel, { color: colors.textBody }]} numberOfLines={1}>{label}</Text>
      </View>
    </Ledge>
  );
}

export default function ProgressScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { currentStreak, longestStreak, totalWordsLearned, learnedWords, dailyGoal } = useAppStore();
  const [showAll, setShowAll] = useState(false);

  const now = new Date();
  const todayKey = localDateKey(now);
  const goal = Math.max(1, dailyGoal);
  const counts = useMemo(() => countsByDay(learnedWords), [learnedWords]);
  const countOn = (key: string) => counts.get(key) ?? 0;

  const todayCount = countOn(todayKey);
  const weekTotal = currentWeekKeys(now).reduce((sum, key) => sum + countOn(key), 0);
  const cells = monthCells(now);
  const monthName = now.toLocaleDateString("en-US", { month: "long" });
  const monthGoalDays = goalDays(counts, goal, todayKey.slice(0, 7));
  const recent = useMemo(
    () => recentlyLearned(learnedWords, showAll ? learnedWords.length : RECENT),
    [learnedWords, showAll],
  );

  const fading = useMemo(() => fadingSoonest(learnedWords, FADING), [learnedWords]);

  // Calendar colours: goal days are raised green tiles; quiet days stay plain.
  const someBg = isDark ? colors.primaryLight : blue[50];
  const someFg = isDark ? blue[100] : blue[800];

  return (
    <Container padded={false}>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View>
          <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} accessibilityRole="header">
            Progress
          </Text>
          <Text variant="plain" style={[styles.summary, { color: colors.textBody }]}>
            {totalWordsLearned === 0
              ? "Your words and streaks will show up here"
              : `${totalWordsLearned} ${totalWordsLearned === 1 ? "word" : "words"} learned`}
          </Text>
        </View>

        {/* Today: goal ring, streak and this week */}
        <HeroCard style={styles.heroFace}>
          <View style={styles.heroTop}>
            <GoalRing
              progress={todayCount / goal}
              size={92}
              strokeWidth={10}
              color="#FFFFFF"
              trackColor="rgba(255,255,255,0.22)"
              accessibilityLabel={`${todayCount} of ${goal} words learned today`}
            >
              <Text variant="plain" style={styles.ringValue}>{todayCount}/{goal}</Text>
              <Text variant="plain" style={styles.ringLabel}>today</Text>
            </GoalRing>
            <View style={styles.heroText}>
              <Text variant="plain" style={[type.cardTitle, styles.heroTitle]}>
                {goalHeadline(todayCount, goal)}
              </Text>
              <View style={styles.streakChip}>
                <Chip
                  tone="difficulty"
                  label={currentStreak > 0 ? `${currentStreak}-day streak` : "Start a streak today"}
                  icon={<Ionicons name="flame" size={15} color={amber[400]} />}
                />
              </View>
            </View>
          </View>
          <WeekDots counts={counts} goal={goal} />
        </HeroCard>

        {/* Three numbers, each saying something the hero doesn't */}
        <View style={styles.tiles}>
          <StatTile
            icon="book"
            iconColor={blue[600]}
            tint={isDark ? colors.primaryLight : blue[50]}
            value={weekTotal}
            label="This week"
          />
          <StatTile
            icon="flame"
            iconColor={amber[400]}
            tint={colors.streakLight}
            value={longestStreak}
            label="Best streak"
          />
          <StatTile
            icon="trophy"
            iconColor={isDark ? green[200] : green[600]}
            tint={colors.correctLight}
            value={goalDays(counts, goal)}
            label="Goal days"
          />
        </View>

        {/* Memory: how strong the learned words are, and which fade first */}
        {learnedWords.length > 0 && (
          <View style={styles.recent}>
            <SectionLabel>Memory</SectionLabel>
            <MemoryCard learned={learnedWords} />
            <ReviewButton testID="progress-review-button" />
            {fading.length > 0 && (
              <>
                <SectionLabel>Fading soonest</SectionLabel>
                <View style={[styles.card, styles.listCard, { backgroundColor: colors.surface }]}>
                  {fading.map((w, i) => {
                    const when = reviewLabel(w, todayKey);
                    const whenText = when === "Today" ? "due today" : when.toLowerCase();
                    return (
                      <Pressable
                        key={w.wordId}
                        onPress={() => router.push(`/word/${encodeURIComponent(w.wordId)}`)}
                        accessibilityRole="button"
                        accessibilityLabel={`${w.wordId}, ${strengthOf(w).toLowerCase()}, ${whenText}. Open word`}
                        style={({ pressed }) => [
                          styles.recentRow,
                          i > 0 && { borderTopWidth: 1.5, borderTopColor: colors.border },
                          pressed && styles.pressed,
                        ]}
                      >
                        <StrengthBars word={w} />
                        <Text variant="plain" style={[styles.recentWord, { color: colors.textHeading }]} numberOfLines={1}>
                          {w.wordId}
                        </Text>
                        <Text variant="plain" style={[styles.recentDay, { color: colors.textBody }]}>{whenText}</Text>
                        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        {/* This month against the daily goal */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.monthHead}>
            <Text variant="plain" style={[type.cardTitle, { color: colors.textHeading }]}>{monthName}</Text>
            {monthGoalDays > 0 && (
              <Chip tone="correct" label={`Goal hit ${monthGoalDays} ${monthGoalDays === 1 ? "day" : "days"}`} />
            )}
          </View>
          <View style={styles.calendar}>
            {WEEK_LETTERS.map((letter, i) => (
              // Each day says its full date, so the letters are only for sight.
              <View key={`h${i}`} style={styles.calendarSlot} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Text variant="plain" style={[styles.calendarHead, { color: colors.textMuted }]}>{letter}</Text>
              </View>
            ))}
            {cells.map((cell, i) => {
              if (!cell) return <View key={`pad${i}`} style={styles.calendarSlot} />;
              const count = countOn(cell.key);
              const status = dayStatus(cell.key, todayKey, count, goal);
              const isToday = cell.key === todayKey;
              const label =
                status === "future"
                  ? `${monthName} ${cell.day}: to come`
                  : `${monthName} ${cell.day}${isToday ? ", today" : ""}: ${count} ${count === 1 ? "word" : "words"}${status === "goal" ? ", goal met" : ""}`;

              let day;
              if (status === "goal") {
                day = (
                  <Ledge tone="success" depth={ledge.small} borderRadius={CELL / 2} faceStyle={styles.cell}>
                    <Text variant="plain" style={[styles.cellText, styles.cellOnGreen]}>{cell.day}</Text>
                  </Ledge>
                );
              } else {
                const look = isToday
                  ? { backgroundColor: someBg, borderWidth: 2, borderColor: blue[400] }
                  : status === "some" ? { backgroundColor: someBg } : null;
                const fg = isToday || status === "some" ? someFg : status === "future" ? colors.textMuted : colors.textBody;
                day = (
                  <View style={[styles.cell, look]}>
                    <Text variant="plain" style={[styles.cellText, { color: fg }]}>{cell.day}</Text>
                  </View>
                );
              }
              return (
                <View key={cell.key} style={styles.calendarSlot} accessible accessibilityLabel={label}>
                  {day}
                </View>
              );
            })}
          </View>
        </View>

        {/* The words themselves */}
        {learnedWords.length > 0 && (
          <View style={styles.recent}>
            <View style={styles.recentHead}>
              <SectionLabel>Recently learned</SectionLabel>
              {learnedWords.length > RECENT && (
                <Pressable
                  onPress={() => setShowAll((v) => !v)}
                  accessibilityRole="button"
                  hitSlop={8}
                  testID="learned-see-all"
                >
                  <Text variant="plain" style={[styles.link, { color: colors.primaryLightText }]}>
                    {showAll ? "Show fewer" : `See all ${learnedWords.length} ›`}
                  </Text>
                </Pressable>
              )}
            </View>
            <View style={[styles.card, styles.listCard, { backgroundColor: colors.surface }]}>
              {recent.map((w, i) => (
                <Pressable
                  key={w.wordId}
                  onPress={() => router.push(`/word/${encodeURIComponent(w.wordId)}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${w.wordId}, learned ${learnedDayLabel(w.lastReviewed, now).toLowerCase()}. Open word`}
                  style={({ pressed }) => [
                    styles.recentRow,
                    i > 0 && { borderTopWidth: 1.5, borderTopColor: colors.border },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.check, { backgroundColor: colors.correct }]}>
                    <Ionicons name="checkmark" size={14} color={colors.correctText} />
                  </View>
                  <Text variant="plain" style={[styles.recentWord, { color: colors.textHeading }]} numberOfLines={1}>
                    {w.wordId}
                  </Text>
                  <Text variant="plain" style={[styles.recentDay, { color: colors.textBody }]}>
                    {learnedDayLabel(w.lastReviewed, now)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </Container>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 },
  pressed: { opacity: 0.75 },
  summary: { fontSize: 15, fontWeight: "700" },

  heroFace: { padding: 18, gap: 16 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 16 },
  heroText: { flex: 1, gap: 8 },
  heroTitle: { color: "#FFFFFF" },
  streakChip: { flexDirection: "row" },
  ringValue: { color: "#FFFFFF", fontSize: 24, lineHeight: 30, fontWeight: "900" },
  ringLabel: { color: heroText.muted, fontSize: 12, lineHeight: 16, fontWeight: "800" },

  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1 },
  tileFace: { padding: 12 },
  tileInner: { gap: 4 },
  tileIcon: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tileValue: { fontSize: 26, lineHeight: 34, fontWeight: "900" },
  tileLabel: { fontSize: 13, lineHeight: 18, fontWeight: "700" },

  card: { borderRadius: radius.card, padding: 16 },
  monthHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  calendar: { flexDirection: "row", flexWrap: "wrap", rowGap: 6 },
  calendarSlot: { width: `${100 / 7}%`, height: CELL + ledge.small, alignItems: "center", justifyContent: "flex-start" },
  calendarHead: { fontSize: 12, lineHeight: CELL, fontWeight: "800" },
  cell: { width: CELL, height: CELL, borderRadius: CELL / 2, alignItems: "center", justifyContent: "center" },
  cellText: { fontSize: 14, fontWeight: "800" },
  cellOnGreen: { color: "#FFFFFF" },

  recent: { gap: 8 },
  recentHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  link: { fontSize: 15, fontWeight: "800" },
  listCard: { paddingVertical: 4 },
  recentRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12 },
  check: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  recentWord: { flex: 1, fontSize: 17, fontWeight: "800" },
  recentDay: { fontSize: 13, fontWeight: "700" },
});
