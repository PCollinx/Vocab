import { useEffect, useMemo } from "react";
import { Modal, Pressable, SectionList, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useShallow } from "zustand/react/shallow";
import { LedgeButton, RoundButton } from "../Ledge";
import { Text } from "../Text";
import { radius } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { useAppStore } from "../../store/appStore";
import { localDateKey, shiftDateKey } from "../../utils/date";
import { groupByDay, nextReminderAt, wordsToLearn, type ReminderLogItem } from "../../utils/reminderHistory";
import { REMINDERS_PER_DAY, reminderTimes } from "../../utils/wordPlan";

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "Today", "Yesterday", or "Sun, Dec 13". */
function dayLabel(dateKey: string, now: Date) {
  if (dateKey === localDateKey(now)) return "Today";
  if (dateKey === shiftDateKey(-1, now)) return "Yesterday";
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** "15:00", "Tomorrow 09:00", or "Thu 09:00". */
function nextLabel(at: Date, now: Date) {
  if (localDateKey(at) === localDateKey(now)) return clock(at);
  if (localDateKey(at) === shiftDateKey(1, now)) return `Tomorrow ${clock(at)}`;
  return `${at.toLocaleDateString("en-US", { weekday: "short" })} ${clock(at)}`;
}

/** "at 15:00", "tomorrow at 09:00", or "on Thu at 09:00". */
function whenPhrase(at: Date, now: Date) {
  if (localDateKey(at) === localDateKey(now)) return `at ${clock(at)}`;
  if (localDateKey(at) === shiftDateKey(1, now)) return `tomorrow at ${clock(at)}`;
  return `on ${at.toLocaleDateString("en-US", { weekday: "short" })} at ${clock(at)}`;
}

/**
 * Bottom sheet of the reminders that went off, by day, newest first: each
 * word with its meaning and whether it's learned, the next reminder, and a
 * quiz on the reminded words still to learn.
 */
export function NotificationHistorySheet({
  visible,
  onClose,
  onOpenWord,
  onPractise,
  onOpenSettings,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenWord: (word: string) => void;
  onPractise: () => void;
  onOpenSettings: () => void;
}) {
  const { colors, isDark } = useTheme();
  // Dark mode raises the sheet a step above the page, and its rows a step
  // above the sheet, so it doesn't melt into the dimmed screen behind.
  const sheetBg = isDark ? colors.surface : colors.background;
  const rowBg = isDark ? colors.surfaceElevated : colors.surface;
  const edge = isDark ? colors.borderStrong : colors.border;
  const {
    history,
    scheduled,
    learnedWords,
    reminderEnabled,
    reminderTime,
    notificationInterval,
    dailyGoal,
    collectReminderHistory,
  } = useAppStore(
    useShallow((s) => ({
      history: s.notificationHistory,
      scheduled: s.scheduledReminders,
      learnedWords: s.learnedWords,
      reminderEnabled: s.reminderEnabled,
      reminderTime: s.reminderTime,
      notificationInterval: s.notificationInterval,
      dailyGoal: s.dailyGoal,
      collectReminderHistory: s.collectReminderHistory,
    })),
  );

  // Log whatever has gone off since the schedule was last checked.
  useEffect(() => {
    if (visible) collectReminderHistory();
  }, [visible, collectReminderHistory]);

  const now = new Date();
  const learned = useMemo(() => new Set(learnedWords.map((w) => w.wordId.toLowerCase())), [learnedWords]);
  const isLearned = (item: ReminderLogItem) => learned.has(item.word.toLowerCase());
  const sections = useMemo(
    () => groupByDay(history).map((g) => ({ title: g.dateKey, data: g.items })),
    [history],
  );
  const toLearn = wordsToLearn(history, learned).length;
  const next = reminderEnabled ? nextReminderAt(scheduled, now) : null;
  const perDay = reminderTimes(reminderTime, notificationInterval, Math.min(dailyGoal, REMINDERS_PER_DAY)).length;
  const schedule = reminderEnabled
    ? `${perDay} a day from ${reminderTime}${perDay > 1 ? `, every ${notificationInterval === 1 ? "hour" : `${notificationInterval} hours`}` : ""}`
    : "Reminders are off";
  const practiseTitle =
    toLearn <= 5 ? `Practise ${toLearn} ${toLearn === 1 ? "word" : "words"} to learn` : `Practise 5 of ${toLearn} words to learn`;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, isDark && styles.overlayDark]}>
        {/* The dimmed area above the sheet closes it; a layer of its own so
            the sheet's contents stay separate for screen readers. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close reminders" accessibilityRole="button" />
        <View style={[styles.sheet, { backgroundColor: sheetBg }]}>
          <View style={[styles.handle, { backgroundColor: edge }]} />

          <View style={styles.header}>
            <View style={styles.flex}>
              <Text variant="plain" style={[styles.title, { color: colors.textHeading }]} accessibilityRole="header">
                Reminders
              </Text>
              <Text variant="plain" style={[styles.schedule, { color: colors.textBody }]}>
                {schedule}
                {" · "}
                <Text
                  variant="plain"
                  style={[styles.link, { color: colors.primaryLightText }]}
                  onPress={onOpenSettings}
                  accessibilityRole="link"
                  testID="reminders-change"
                >
                  {reminderEnabled ? "Change" : "Turn on"}
                </Text>
              </Text>
            </View>
            <RoundButton icon="close" label="Close" onPress={onClose} face={rowBg} />
          </View>

          {history.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-outline" size={44} color={colors.textBody} />
              <Text variant="plain" style={[styles.emptyTitle, { color: colors.textHeading }]}>
                No reminders yet
              </Text>
              <Text variant="plain" style={[styles.emptyBody, { color: colors.textBody }]}>
                {next
                  ? `Your first one comes ${whenPhrase(next, now)}, with a word and what it means.`
                  : "Turn reminders on to get a word and what it means through the day."}
              </Text>
            </View>
          ) : (
            <SectionList
              sections={sections}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              stickySectionHeadersEnabled={false}
              contentContainerStyle={styles.list}
              ListHeaderComponent={
                <View style={styles.listHead}>
                  {toLearn > 0 && (
                    <LedgeButton
                      title={practiseTitle}
                      icon="play"
                      tone="reward"
                      height={52}
                      onPress={onPractise}
                      testID="reminders-practise"
                    />
                  )}
                  {next && (
                    <View style={[styles.next, { borderColor: edge }]}>
                      <Text variant="plain" style={[styles.time, { color: colors.textBody }]}>
                        {nextLabel(next, now)}
                      </Text>
                      <Text variant="plain" style={[styles.nextText, { color: colors.textBody }]}>
                        Next reminder
                      </Text>
                      <Ionicons name="time-outline" size={20} color={colors.textBody} />
                    </View>
                  )}
                </View>
              }
              renderSectionHeader={({ section }) => {
                const learnedCount = section.data.filter(isLearned).length;
                return (
                  <View style={styles.dayHead}>
                    <Text variant="plain" style={[styles.dayLabel, { color: colors.primaryLightText }]} accessibilityRole="header">
                      {dayLabel(section.title, now).toUpperCase()}
                    </Text>
                    <Text variant="plain" style={[styles.dayCount, { color: colors.textBody }]}>
                      {learnedCount} of {section.data.length} learned
                    </Text>
                  </View>
                );
              }}
              renderItem={({ item }) => {
                const done = isLearned(item);
                return (
                  <Pressable
                    onPress={() => {
                      onClose();
                      onOpenWord(item.word);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${clock(new Date(item.at))}, ${item.word}${item.partOfSpeech ? `, ${item.partOfSpeech}` : ""}. ${done ? "Learned" : "To learn"}. Open word`}
                    style={({ pressed }) => [styles.row, { backgroundColor: rowBg }, pressed && styles.pressed]}
                  >
                    <Text variant="plain" style={[styles.time, { color: colors.textBody }]}>
                      {clock(new Date(item.at))}
                    </Text>
                    <View style={styles.rowText}>
                      <Text variant="plain" style={[styles.word, { color: colors.textHeading }]} numberOfLines={1}>
                        {item.word}
                        {!!item.partOfSpeech && (
                          <Text variant="plain" style={[styles.pos, { color: colors.textBody }]}>
                            {"  "}
                            {item.partOfSpeech}
                          </Text>
                        )}
                      </Text>
                      {!!item.definition && (
                        <Text variant="plain" style={[styles.meaning, { color: colors.textBody }]} numberOfLines={1}>
                          {item.definition}
                        </Text>
                      )}
                    </View>
                    {done ? (
                      <View style={[styles.check, { backgroundColor: colors.correct }]}>
                        <Ionicons name="checkmark" size={15} color={colors.correctText} />
                      </View>
                    ) : (
                      <View style={[styles.toLearn, { backgroundColor: colors.streakLight }]}>
                        <Text variant="plain" style={[styles.toLearnText, { color: colors.streakLightText }]}>
                          To learn
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  overlay: { flex: 1, backgroundColor: "rgba(20,20,19,0.45)", justifyContent: "flex-end" },
  overlayDark: { backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { height: "82%", borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10 },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginBottom: 8 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "900" },
  schedule: { fontSize: 14, fontWeight: "700" },
  link: { fontSize: 14, fontWeight: "800" },

  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  listHead: { gap: 10, paddingTop: 4, paddingBottom: 2 },
  next: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderRadius: radius.card,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  nextText: { flex: 1, fontSize: 15, fontWeight: "700" },
  dayHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 12 },
  dayLabel: { fontSize: 13, fontWeight: "800", letterSpacing: 1.2 },
  dayCount: { fontSize: 13, fontWeight: "700" },

  row: { borderRadius: radius.card, paddingVertical: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  time: { width: 46, fontSize: 14, fontWeight: "800" },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  word: { fontSize: 18, lineHeight: 24, fontWeight: "800" },
  pos: { fontSize: 13, fontWeight: "700" },
  meaning: { fontSize: 15 },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  toLearn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.chip },
  toLearnText: { fontSize: 12, fontWeight: "800" },

  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 32, paddingBottom: 60 },
  emptyTitle: { fontSize: 20, fontWeight: "900" },
  emptyBody: { fontSize: 16, lineHeight: 23, textAlign: "center" },
});
