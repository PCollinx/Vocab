/**
 * Home: today's words.
 *
 * Layout (design pass 2026-12-13, option B "word tabs"): a row of word tabs
 * picks which word shows in a FIXED stage. The stage never changes size, so
 * nothing on screen moves when you switch words; long entries scroll inside
 * the white card instead. The pieces live in src/components/home.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useShallow } from "zustand/react/shallow";
import { Container, Ledge, LedgeButton, RoundButton, Text } from "../../src/components";
import { NotificationHistorySheet } from "../../src/components/home/NotificationHistorySheet";
import { WordStage } from "../../src/components/home/WordStage";
import { WordTab } from "../../src/components/home/WordTab";
import { radius, tones, type } from "../../src/constants/design";
import { useTheme } from "../../src/context/ThemeContext";
import { localDateKey } from "../../src/utils/date";
import { goalHeadline } from "../../src/utils/progressStats";
import { useAppStore } from "../../src/store/appStore";
import { announce } from "../../src/utils/announce";
import { Word } from "../../src/types";

// ─── Home Screen ──────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const {
    currentStreak,
    toggleBookmark,
    isWordBookmarked,
    notificationHistory,
    dailyWords,
    dailyWordsDate,
    currentWordIndex,
    isLoadingDailyWords,
    dailyWordsError,
    fetchDailyWords,
    appendDailyWords,
    setCurrentWordIndex,
    learnedWords,
    markWordLearned,
    pendingNotification,
    dailyGoal,
  } = useAppStore(
    useShallow((s) => ({
      currentStreak: s.currentStreak,
      toggleBookmark: s.toggleBookmark,
      isWordBookmarked: s.isWordBookmarked,
      notificationHistory: s.notificationHistory,
      dailyWords: s.dailyWords,
      dailyWordsDate: s.dailyWordsDate,
      currentWordIndex: s.currentWordIndex,
      isLoadingDailyWords: s.isLoadingDailyWords,
      dailyWordsError: s.dailyWordsError,
      fetchDailyWords: s.fetchDailyWords,
      appendDailyWords: s.appendDailyWords,
      setCurrentWordIndex: s.setCurrentWordIndex,
      learnedWords: s.learnedWords,
      markWordLearned: s.markWordLearned,
      pendingNotification: s.pendingNotification,
      dailyGoal: s.dailyGoal,
    })),
  );

  const [showNotificationHistory, setShowNotificationHistory] = useState(false);
  const tabsRef = useRef<ScrollView>(null);
  const tabX = useRef<Record<number, { x: number; width: number }>>({});
  const tabsWidth = useRef(0);

  const todayKey = localDateKey();
  const todayLearnedCount = learnedWords.filter(
    (w) => w.lastReviewed && localDateKey(new Date(w.lastReviewed)) === todayKey,
  ).length;
  const goal = Math.max(1, dailyGoal);
  const canReview = learnedWords.length >= 4;

  const learnedSet = useMemo(
    () => new Set(learnedWords.map((l) => l.wordId.toLowerCase())),
    [learnedWords],
  );
  const isLearned = useCallback((w: Word) => learnedSet.has(w.word.toLowerCase()), [learnedSet]);

  const N = dailyWords.length;
  const index = Math.min(Math.max(currentWordIndex, 0), Math.max(N - 1, 0));
  const current = N > 0 ? dailyWords[index] : null;
  const allDailyLearned = N > 0 && dailyWords.every(isLearned);

  useEffect(() => {
    fetchDailyWords();
  }, [fetchDailyWords]);

  // Keep the set going: once every word is learned, or the last tab is open,
  // quietly fetch more words (they appear as new tabs).
  useEffect(() => {
    if (!isLoadingDailyWords && N > 0 && (allDailyLearned || index >= N - 1)) {
      appendDailyWords();
    }
  }, [allDailyLearned, index, N, isLoadingDailyWords, appendDailyWords]);

  // Bring the active tab into view: when it changes, and when it is first laid
  // out (on launch the tabs measure after this effect has already run).
  const scrollToTab = useCallback((i: number, animated: boolean) => {
    const pos = tabX.current[i];
    if (!pos) return;
    const target = Math.max(0, pos.x - (tabsWidth.current - pos.width) / 2);
    tabsRef.current?.scrollTo({ x: target, animated });
  }, []);
  useEffect(() => {
    scrollToTab(index, true);
  }, [index, N, scrollToTab]);

  // When the app opens from a notification tap, show that word once daily
  // words are loaded: by slot index when the reminder is for today's set, else
  // by name. Reminders repeat weekly, so one can name a word from another
  // day; open that word's own page then.
  useEffect(() => {
    if (!pendingNotification || isLoadingDailyWords || N === 0) return;
    const { word, slotIndex, dateKey } = pendingNotification;

    let idx = -1;
    if (dateKey && dateKey === dailyWordsDate && slotIndex != null && dailyWords[slotIndex]) {
      idx = slotIndex;
    } else {
      idx = dailyWords.findIndex((w) => w.word.toLowerCase() === word.toLowerCase());
    }

    if (idx !== -1) {
      setCurrentWordIndex(idx);
    } else {
      router.push(`/word/${encodeURIComponent(word.toLowerCase())}`);
    }
    useAppStore.setState({ pendingNotification: null });
  }, [pendingNotification, isLoadingDailyWords, N, dailyWords, dailyWordsDate, setCurrentWordIndex, router]);

  const goTo = (i: number) => setCurrentWordIndex(Math.min(Math.max(i, 0), N - 1));
  const nextWord = () => {
    const next = (index + 1) % N;
    goTo(next);
    announce(`Word ${next + 1} of ${N}: ${dailyWords[next].word}`, true);
  };

  const learnCurrent = () => {
    if (!current) return;
    markWordLearned(current.word);
    // Move on to the next word still to learn, looking after this one first.
    const next = Array.from({ length: N - 1 }, (_, k) => (index + 1 + k) % N).find(
      (k) => !isLearned(dailyWords[k]),
    );
    if (next != null) goTo(next);
    // The stage changes under the screen reader's focus: say what happened.
    announce(
      next != null
        ? `${current.word} learned. Next word: ${dailyWords[next].word}`
        : `${current.word} learned. That’s all of today’s words.`,
      true,
    );
  };

  const openWord = (w: string) => router.push(`/word/${encodeURIComponent(w.toLowerCase())}`);
  // The bell's dot: a word reminded today that isn't learned yet.
  const remindedToLearnToday = notificationHistory.some(
    (n) => localDateKey(new Date(n.at)) === todayKey && !learnedSet.has(n.word.toLowerCase()),
  );

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  const showLoading = isLoadingDailyWords && (N === 0 || !!pendingNotification);

  return (
    <Container padded={false}>
      <View style={styles.screen}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text variant="plain" style={[styles.date, { color: colors.textBody }]}>
              {today}
            </Text>
            <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} accessibilityRole="header">
              Today’s words
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/progress")}
            accessibilityRole="button"
            accessibilityLabel={`Streak: ${currentStreak} ${currentStreak === 1 ? "day" : "days"}. Open progress`}
            testID="home-streak"
            hitSlop={6}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <View style={[styles.streak, { backgroundColor: colors.streakLight }]}>
              <Ionicons name="flame" size={17} color={colors.streak} />
              <Text variant="plain" style={[styles.streakText, { color: colors.streakLightText }]}>
                {currentStreak}
              </Text>
            </View>
          </Pressable>
          <RoundButton
            icon="notifications-outline"
            label="Notification history"
            onPress={() => setShowNotificationHistory(true)}
            badge={remindedToLearnToday}
          />
        </View>

        {/* Word tabs + goal */}
        {N > 0 && (
          <View style={styles.tabsBlock}>
            <ScrollView
              ref={tabsRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tabsScroll}
              contentContainerStyle={styles.tabsRow}
              onLayout={(e) => (tabsWidth.current = e.nativeEvent.layout.width)}
              accessibilityRole="tablist"
            >
              {dailyWords.map((w, i) => (
                <WordTab
                  key={`${w.word}-${i}`}
                  word={w.word}
                  index={i}
                  active={i === index}
                  learned={isLearned(w)}
                  onPress={() => goTo(i)}
                  onLayout={(e) => {
                    const first = !tabX.current[i];
                    tabX.current[i] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width };
                    if (first && i === index) scrollToTab(i, false);
                  }}
                />
              ))}
            </ScrollView>
            <View
              style={styles.goalRow}
              accessible
              accessibilityLabel={`${todayLearnedCount} of ${goal} learned today. ${goalHeadline(todayLearnedCount, goal)}`}
            >
              <View style={[styles.goalCount, { backgroundColor: colors.correctLight }]}>
                <Text variant="plain" style={[styles.goalCountText, { color: colors.correctLightText }]}>
                  {todayLearnedCount}/{goal}
                </Text>
              </View>
              <Text variant="plain" style={[styles.goalText, { color: colors.textHeading }]}>
                {goalHeadline(todayLearnedCount, goal)}
              </Text>
            </View>
          </View>
        )}

        {/* Stage: fixed size, whatever the word */}
        <View style={styles.stageWrap}>
          {showLoading ? (
            // Words come from the bundled pack, so this lasts a frame at most:
            // an empty card holds the stage's place without a spinner flash.
            <View
              style={[styles.stateCard, { backgroundColor: colors.surface }]}
              accessibilityLabel="Loading today’s words"
            />
          ) : dailyWordsError && !current ? (
            <View style={[styles.stateCard, styles.centerFill, { backgroundColor: colors.surface }]}>
              <Ionicons name="cloud-offline-outline" size={44} color={colors.textMuted} />
              <Text variant="plain" style={[type.cardTitle, { color: colors.textHeading }]}>
                Could not load words
              </Text>
              <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>
                Check your connection and try again.
              </Text>
              <LedgeButton title="Try again" onPress={fetchDailyWords} style={styles.retry} />
            </View>
          ) : current ? (
            <WordStage
              word={current}
              learned={isLearned(current)}
              saved={isWordBookmarked(current.id)}
              onLearn={learnCurrent}
              onNext={nextWord}
              onSave={() => toggleBookmark(current)}
              onOpen={openWord}
            />
          ) : null}
        </View>

        {/* Review: always in the same place */}
        <Pressable
          onPress={() => router.push("/quiz")}
          accessibilityRole="button"
          accessibilityLabel={canReview ? `Review ${learnedWords.length} learned words` : "Try a quick quiz"}
        >
          {({ pressed }) => (
            <Ledge tone="reward" pressed={pressed} faceStyle={styles.reviewFace}>
              <Ionicons name="play" size={18} color={tones.reward.text} />
              <Text variant="plain" style={[styles.reviewTitle, { color: tones.reward.text }]} numberOfLines={1}>
                {canReview ? `Review ${learnedWords.length} learned words` : "Try a quick quiz"}
              </Text>
              <Text variant="plain" style={[styles.reviewMeta, { color: tones.reward.text }]}>
                5 questions
              </Text>
              <Ionicons name="chevron-forward" size={18} color={tones.reward.text} />
            </Ledge>
          )}
        </Pressable>
      </View>


      <NotificationHistorySheet
        visible={showNotificationHistory}
        onClose={() => setShowNotificationHistory(false)}
        onOpenWord={openWord}
        onPractise={() => {
          setShowNotificationHistory(false);
          router.push({ pathname: "/quiz", params: { scope: "reminders" } });
        }}
        onOpenSettings={() => {
          setShowNotificationHistory(false);
          router.navigate("/(tabs)/profile");
        }}
      />
    </Container>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 12 },

  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  date: { fontSize: 14, fontWeight: "700" },
  streak: {
    height: 36,
    minWidth: 52,
    paddingHorizontal: 12,
    borderRadius: radius.chip,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  streakText: { fontSize: 16, fontWeight: "900" },

  tabsBlock: { gap: 8 },
  // Bleed to the screen edges so tabs scroll under them, not inside a box.
  tabsScroll: { marginHorizontal: -16, flexGrow: 0 },
  tabsRow: { gap: 8, paddingHorizontal: 12, paddingVertical: 2 },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goalCount: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.chip },
  goalCountText: { fontSize: 14, fontWeight: "900" },
  goalText: { fontSize: 15, fontWeight: "700", flexShrink: 1 },

  stageWrap: { flex: 1, minHeight: 0 },

  stateCard: { flex: 1, borderRadius: radius.card, padding: 24 },
  centerFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  centerText: { textAlign: "center" },
  retry: { marginTop: 8, minWidth: 160 },

  reviewFace: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  reviewTitle: { flex: 1, fontSize: 16, fontWeight: "800" },
  reviewMeta: { fontSize: 14, fontWeight: "700" },
});
