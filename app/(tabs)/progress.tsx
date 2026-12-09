import { useMemo } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Container, Text, Card, ScreenHeader, GoalRing } from "../../src/components";
import { amber, blue, green, spacing, borderRadius } from "../../src/constants";
import { useTheme } from "../../src/context/ThemeContext";
import { useAppStore } from "../../src/store/appStore";
import { localDateKey } from "../../src/utils/date";
import {
  countsByDay,
  currentWeekKeys,
  dayStatus,
  monthCells,
  DayStatus,
} from "../../src/utils/progressStats";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function headline(count: number, goal: number) {
  const remaining = goal - count;
  if (remaining > 0) return `${remaining} more ${remaining === 1 ? "word" : "words"} to hit today’s goal`;
  return count > goal ? `Goal smashed: ${count} words today` : "Daily goal met!";
}

export default function ProgressScreen() {
  const { colors } = useTheme();
  const { currentStreak, longestStreak, totalWordsLearned, learnedWords, dailyGoal } = useAppStore();

  const now = new Date();
  const todayKey = localDateKey(now);
  const goal = Math.max(1, dailyGoal);
  const counts = useMemo(() => countsByDay(learnedWords), [learnedWords]);
  const countOn = (key: string) => counts.get(key) ?? 0;

  const todayCount = countOn(todayKey);
  const weekKeys = currentWeekKeys(now);
  const weekTotal = weekKeys.reduce((sum, key) => sum + countOn(key), 0);
  const cells = monthCells(now);
  const monthName = now.toLocaleDateString("en-US", { month: "long" });
  const todayLabel = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const dotStyle = (key: string) => {
    const status = dayStatus(key, todayKey, countOn(key), goal);
    if (status === "goal") return styles.dotMet;
    if (key === todayKey) return styles.dotToday;
    if (status === "future") return styles.dotFuture;
    return status === "some" ? styles.dotSome : styles.dotNone;
  };

  const cellColors: Record<DayStatus, { bg: string; fg: string }> = {
    goal: { bg: green[600], fg: "#FFFFFF" },
    some: { bg: blue[100], fg: blue[800] },
    none: { bg: "transparent", fg: colors.textBody }, // no shaming for quiet days
    future: { bg: "transparent", fg: colors.textBody },
  };

  return (
    <Container>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <ScreenHeader
          iconName="trending-up"
          eyebrow="LEARNING JOURNEY"
          title="Progress"
          subtitle="Track your learning, day by day"
          count={totalWordsLearned}
          countLabel="learned"
        >
          <Text variant="caption" color="muted">{todayLabel}</Text>
        </ScreenHeader>

        {/* Today: goal ring, streak and this week */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <GoalRing
              progress={todayCount / goal}
              color="#FFFFFF"
              trackColor="rgba(255,255,255,0.22)"
              accessibilityLabel={`${todayCount} of ${goal} words learned today`}
            >
              <Text style={styles.ringValue}>{todayCount}/{goal}</Text>
              <Text style={styles.ringLabel}>today</Text>
            </GoalRing>
            <View style={styles.heroText}>
              <Text style={styles.heroTitle} accessibilityRole="header">
                {headline(todayCount, goal)}
              </Text>
              <View style={styles.streakRow}>
                <Ionicons name="flame" size={18} color={amber[100]} />
                <Text style={styles.streakText}>
                  {currentStreak > 0 ? `${currentStreak}-day streak` : "Learn a word to start a streak"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.weekRow}>
            {weekKeys.map((key, i) => {
              const met = dayStatus(key, todayKey, countOn(key), goal) === "goal";
              return (
                <View key={key} style={styles.weekDay}>
                  <View style={[styles.dot, dotStyle(key)]}>
                    {met && <Ionicons name="checkmark" size={18} color={blue[600]} />}
                  </View>
                  <Text style={styles.weekLetter}>{WEEK_LETTERS[i]}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Totals */}
        <View style={styles.tiles}>
          {[
            { value: weekTotal, label: "This week" },
            { value: totalWordsLearned, label: "All time" },
            { value: longestStreak, label: "Best streak" },
          ].map((tile) => (
            <Card key={tile.label} style={styles.tile}>
              <Text style={[styles.tileValue, { color: colors.textHeading }]}>{tile.value}</Text>
              <Text style={[styles.tileLabel, { color: colors.textBody }]}>{tile.label}</Text>
            </Card>
          ))}
        </View>

        {/* This month against the daily goal */}
        <Card>
          <Text variant="h4" color="heading" style={styles.monthTitle}>{monthName}</Text>
          <View style={styles.calendar}>
            {WEEK_LETTERS.map((letter, i) => (
              <Text key={`h${i}`} style={[styles.calendarHead, { color: colors.textBody }]}>{letter}</Text>
            ))}
            {cells.map((cell, i) => {
              if (!cell) return <View key={`pad${i}`} style={styles.calendarCell} />;
              const count = countOn(cell.key);
              const status = dayStatus(cell.key, todayKey, count, goal);
              const isToday = cell.key === todayKey;
              const { bg, fg } = isToday && status !== "goal" ? cellColors.some : cellColors[status];
              return (
                <View
                  key={cell.key}
                  style={[
                    styles.calendarCell,
                    { backgroundColor: bg },
                    isToday && status !== "goal" && styles.calendarToday,
                  ]}
                  accessible
                  accessibilityLabel={`${monthName} ${cell.day}${isToday ? ", today" : ""}: ${count} ${count === 1 ? "word" : "words"}${status === "goal" ? ", goal met" : ""}`}
                >
                  <Text style={[styles.calendarDay, { color: fg }]}>{cell.day}</Text>
                </View>
              );
            })}
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: green[600] }]} />
              <Text variant="caption" style={{ color: colors.textBody }}>Goal met</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: blue[100] }]} />
              <Text variant="caption" style={{ color: colors.textBody }}>Learned some</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.calendarToday]} />
              <Text variant="caption" style={{ color: colors.textBody }}>Today</Text>
            </View>
          </View>
        </Card>
      </ScrollView>
    </Container>
  );
}

const DOT = 34;

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 20, gap: spacing[4] },

  hero: {
    backgroundColor: blue[600],
    borderRadius: borderRadius["2xl"],
    padding: spacing[5],
    gap: spacing[5],
    marginBottom: 5,
    shadowColor: blue[800],
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: spacing[5] },
  ringValue: { color: "#FFFFFF", fontSize: 28, fontWeight: "800", lineHeight: 32 },
  ringLabel: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  heroText: { flex: 1, gap: spacing[2] },
  heroTitle: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", lineHeight: 26 },
  streakRow: { flexDirection: "row", alignItems: "center", gap: spacing[1] },
  streakText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700", flexShrink: 1 },

  weekRow: { flexDirection: "row", justifyContent: "space-between" },
  weekDay: { alignItems: "center", gap: spacing[1] },
  weekLetter: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: "center", justifyContent: "center" },
  dotMet: { backgroundColor: "#FFFFFF" },
  dotToday: { backgroundColor: "rgba(255,255,255,0.35)", borderWidth: 3, borderColor: "#FFFFFF" },
  dotSome: { backgroundColor: "rgba(255,255,255,0.35)" },
  dotNone: { borderWidth: 2, borderColor: "rgba(255,255,255,0.5)" },
  dotFuture: { borderWidth: 2, borderColor: "rgba(255,255,255,0.5)", borderStyle: "dashed" },

  tiles: { flexDirection: "row", gap: spacing[3] },
  tile: { flex: 1, gap: 2 },
  tileValue: { fontSize: 26, fontWeight: "800" },
  tileLabel: { fontSize: 13, fontWeight: "700" },

  monthTitle: { marginBottom: spacing[3] },
  calendar: { flexDirection: "row", flexWrap: "wrap", rowGap: 6 },
  calendarHead: { width: `${100 / 7}%`, textAlign: "center", fontSize: 12, fontWeight: "700", marginBottom: 2 },
  calendarCell: {
    width: `${100 / 7}%`,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarToday: { borderWidth: 2, borderColor: blue[600], backgroundColor: blue[100] },
  calendarDay: { fontSize: 14, fontWeight: "700" },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: spacing[4], marginTop: spacing[4] },
  legendItem: { flexDirection: "row", alignItems: "center", gap: spacing[2] },
  legendSwatch: { width: 14, height: 14, borderRadius: 7 },
});
