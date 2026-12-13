/**
 * Home: today's words.
 *
 * Layout (design pass 2026-12-13, option B "word tabs"): a row of word tabs
 * picks which word shows in a FIXED stage. The stage never changes size, so
 * nothing on screen moves when you switch words; long entries scroll inside
 * the white card instead.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import {
  Chip,
  Container,
  HeroCard,
  Ledge,
  LedgeButton,
  RoundButton,
  SectionLabel,
  Text,
} from "../../src/components";
import { heroText, ledge, radius, tones, type } from "../../src/constants/design";
import { useTheme } from "../../src/context/ThemeContext";
import { localDateKey } from "../../src/utils/date";
import { goalHeadline } from "../../src/utils/progressStats";
import { useAppStore } from "../../src/store/appStore";
import { Word } from "../../src/types";
import { cleanRelated } from "../../src/utils/wordFilter";
import { randomBonusCard } from "../../src/data/bonusFlashcards";

// ─── Word tabs ────────────────────────────────────────────────────────────────

function WordTab({
  word,
  index,
  active,
  learned,
  onPress,
  onLayout,
}: {
  word: string;
  index: number;
  active: boolean;
  learned: boolean;
  onPress: () => void;
  onLayout: (e: LayoutChangeEvent) => void;
}) {
  const { colors } = useTheme();
  const tone = learned ? "success" : active ? "action" : "neutral";
  const ink = learned || active ? "#FFFFFF" : colors.textHeading;
  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      accessibilityRole="tab"
      accessibilityLabel={`Word ${index + 1}: ${word}${learned ? ", learned" : ""}`}
      accessibilityState={{ selected: active }}
      testID={`word-tab-${index}`}
    >
      {({ pressed }) => (
        <Ledge tone={tone} depth={ledge.small} borderRadius={14} pressed={pressed} faceStyle={styles.tabFace}>
          {learned && <Ionicons name="checkmark" size={16} color={ink} />}
          <Text variant="plain" style={[styles.tabText, { color: ink }]}>
            {word}
          </Text>
        </Ledge>
      )}
    </Pressable>
  );
}

// ─── Loading card ─────────────────────────────────────────────────────────────

function BonusFlashcard() {
  const { colors } = useTheme();
  const [card] = useState(() => randomBonusCard());
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, [fade]);

  return (
    <Animated.View style={[styles.centerFill, { opacity: fade }]}>
      <Chip label="Bonus word" tone="primary" />
      <Text variant="plain" style={[styles.bonusWord, { color: colors.textHeading }]}>
        {card.word}
      </Text>
      <Text variant="plain" style={[styles.bonusPos, { color: colors.textBody }]}>
        {card.partOfSpeech}
      </Text>
      <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>
        {card.definition}
      </Text>
      <View style={styles.bonusFooter}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text variant="plain" style={[type.body, { color: colors.textBody }]}>
          Loading your words…
        </Text>
      </View>
    </Animated.View>
  );
}

// ─── The stage: one word, fixed size ──────────────────────────────────────────

// Step the headword down for long words so it stays on one line. (iOS's
// adjustsFontSizeToFit mis-measures when the word changes in place.)
function headwordSize(word: string) {
  const n = word.length;
  const fontSize = n <= 10 ? 44 : n <= 12 ? 38 : n <= 14 ? 32 : n <= 17 ? 27 : 23;
  return { fontSize, lineHeight: Math.round(fontSize * 1.15) };
}

function WordStage({
  word,
  learned,
  saved,
  onLearn,
  onNext,
  onSave,
  onOpen,
}: {
  word: Word;
  learned: boolean;
  saved: boolean;
  onLearn: () => void;
  onNext: () => void;
  onSave: () => void;
  onOpen: (w: string) => void;
}) {
  const { colors } = useTheme();
  const [speaking, setSpeaking] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const synonyms = cleanRelated(word.synonyms).slice(0, 4);

  // A new word starts at the top of its card.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [word.word]);

  const speak = () => {
    if (speaking) return;
    setSpeaking(true);
    const done = () => setSpeaking(false);
    Speech.speak(word.word, { language: "en", onDone: done, onStopped: done, onError: done });
  };

  return (
    <View style={styles.stage}>
      <HeroCard style={styles.heroFace}>
        <View style={styles.heroTop}>
          <View style={styles.heroWord}>
            <Text
              variant="plain"
              style={[type.headword, styles.white, headwordSize(word.word)]}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {word.word}
            </Text>
            {!!word.pronunciation && (
              <Text variant="plain" style={[styles.ipa, styles.white]}>
                {word.pronunciation}
              </Text>
            )}
          </View>
          <Pressable onPress={speak} accessibilityRole="button" accessibilityLabel={`Play pronunciation of ${word.word}`}>
            {({ pressed }) => (
              <View
                style={[
                  styles.speakLedge,
                  { paddingBottom: pressed ? 1 : ledge.small, marginTop: pressed ? ledge.small - 1 : 0 },
                ]}
              >
                <View style={styles.speakFace}>
                  <Ionicons
                    name={speaking ? "volume-high" : "volume-medium-outline"}
                    size={24}
                    color={heroText.speakerIcon}
                  />
                </View>
              </View>
            )}
          </Pressable>
        </View>
        <View style={styles.heroChips}>
          {!!word.partOfSpeech && <Chip label={word.partOfSpeech} tone="onHero" />}
          {!!word.difficulty && <Chip label={word.difficulty} tone="difficulty" />}
        </View>
      </HeroCard>

      <View style={[styles.meaningCard, { backgroundColor: colors.surface }]}>
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.meaningContent}
          showsVerticalScrollIndicator={false}
        >
          <SectionLabel>Meaning</SectionLabel>
          <Text variant="plain" style={[type.definition, { color: colors.textHeading }]}>
            {word.definition}
          </Text>
          {!!word.example && (
            <Text variant="plain" style={[type.body, styles.example, { color: colors.textBody }]}>
              “{word.example}”
            </Text>
          )}
          {synonyms.length > 0 && (
            <View style={styles.synonyms}>
              <SectionLabel color={colors.correctLightText}>Similar</SectionLabel>
              <View style={styles.chipRow}>
                {synonyms.map((s) => (
                  <Chip key={s} label={s} tone="correct" onPress={() => onOpen(s)} accessibilityLabel={`Open ${s}`} />
                ))}
              </View>
            </View>
          )}
          <Pressable
            onPress={() => onOpen(word.word)}
            accessibilityRole="link"
            hitSlop={8}
            style={({ pressed }) => [styles.fullEntry, pressed && styles.pressed]}
          >
            <Text variant="plain" style={[styles.fullEntryText, { color: colors.primaryDark }]}>
              Full entry
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primaryDark} />
          </Pressable>
        </ScrollView>

        <View style={styles.actions}>
          {learned ? (
            <Pressable
              onPress={onNext}
              testID="learn-button"
              accessibilityRole="button"
              accessibilityLabel={`Learned: ${word.word}. Next word`}
              style={({ pressed }) => [
                styles.learnedButton,
                { backgroundColor: colors.correctLight },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="checkmark-circle" size={20} color={colors.correctLightText} />
              <Text variant="plain" style={[styles.learnedText, { color: colors.correctLightText }]}>
                Learned · next word
              </Text>
            </Pressable>
          ) : (
            <LedgeButton
              title="I know this word"
              tone="success"
              onPress={onLearn}
              testID="learn-button"
              accessibilityLabel={`I know this word: ${word.word}`}
              style={styles.flex}
            />
          )}
          <LedgeButton
            icon={saved ? "bookmark" : "bookmark-outline"}
            tone="action"
            onPress={onSave}
            testID="save-button"
            accessibilityLabel={saved ? `Remove ${word.word} from saved` : `Save ${word.word}`}
            style={styles.saveButton}
          />
        </View>
      </View>
    </View>
  );
}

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
  } = useAppStore();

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
  }, []);

  // Keep the set going: once every word is learned, or the last tab is open,
  // quietly fetch more words (they appear as new tabs).
  useEffect(() => {
    if (!isLoadingDailyWords && N > 0 && (allDailyLearned || index >= N - 1)) {
      appendDailyWords();
    }
  }, [allDailyLearned, index, N]);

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
  // words are loaded. Notifications are daily-repeating, so their word can be
  // stale: prefer the slot index (exact, if it's for today's set), fall back to
  // a text match, and otherwise say so before showing today's set.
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
      Alert.alert(
        "That word has moved on",
        `"${word}" isn't in today's set anymore, so here's what's current instead.`,
      );
    }
    useAppStore.setState({ pendingNotification: null });
  }, [pendingNotification, isLoadingDailyWords, N, dailyWordsDate]);

  const goTo = (i: number) => setCurrentWordIndex(Math.min(Math.max(i, 0), N - 1));
  const nextWord = () => goTo((index + 1) % N);

  const learnCurrent = () => {
    if (!current) return;
    markWordLearned(current.word);
    // Move on to the next word still to learn, looking after this one first.
    const next = Array.from({ length: N - 1 }, (_, k) => (index + 1 + k) % N).find(
      (k) => !isLearned(dailyWords[k]),
    );
    if (next != null) goTo(next);
  };

  const openWord = (w: string) => router.push(`/word/${encodeURIComponent(w.toLowerCase())}`);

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
            badge={notificationHistory.length > 0}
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
            <View style={styles.goalRow}>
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
            <View style={[styles.stateCard, { backgroundColor: colors.surface }]}>
              <BonusFlashcard />
            </View>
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

      {/* Notification History Modal */}
      <Modal
        visible={showNotificationHistory}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNotificationHistory(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowNotificationHistory(false)}>
          <Pressable style={[styles.modalContent, { backgroundColor: colors.background }]} onPress={() => {}}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <Text variant="plain" style={[type.cardTitle, { color: colors.textHeading }]}>
                Notification history
              </Text>
              <RoundButton icon="close" label="Close" onPress={() => setShowNotificationHistory(false)} />
            </View>

            {notificationHistory.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="notifications-off-outline" size={44} color={colors.textMuted} />
                <Text variant="plain" style={[type.definition, { color: colors.textHeading }]}>
                  No notifications yet
                </Text>
                <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>
                  Word reminders will appear here once received
                </Text>
              </View>
            ) : (
              <FlatList
                data={notificationHistory}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.historyList}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      setShowNotificationHistory(false);
                      openWord(item.word);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.historyItem,
                      { backgroundColor: colors.surface },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.historyIcon, { backgroundColor: colors.primaryLight }]}>
                      <Ionicons name="book-outline" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.flex}>
                      <Text variant="plain" style={[styles.historyWord, { color: colors.textHeading }]}>
                        {item.word}
                      </Text>
                      {item.definition ? (
                        <Text variant="plain" style={[type.body, { color: colors.textBody }]} numberOfLines={2}>
                          {item.definition}
                        </Text>
                      ) : null}
                      <Text variant="plain" style={[styles.historyTime, { color: colors.textBody }]}>
                        {new Date(item.receivedAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>
                  </Pressable>
                )}
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </Container>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  white: { color: "#FFFFFF" },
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
  tabFace: { height: 40, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 5 },
  tabText: { fontSize: 16, fontWeight: "800" },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  goalCount: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.chip },
  goalCountText: { fontSize: 14, fontWeight: "900" },
  goalText: { fontSize: 15, fontWeight: "700", flexShrink: 1 },

  stageWrap: { flex: 1, minHeight: 0 },
  stage: { flex: 1, gap: 12 },
  heroFace: { paddingVertical: 18 },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroWord: { flex: 1, minWidth: 0 },
  ipa: { fontSize: 17, marginTop: 2 },
  speakLedge: { backgroundColor: heroText.speakerLedge, borderRadius: 26 },
  speakFace: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroChips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },

  meaningCard: { flex: 1, minHeight: 0, borderRadius: radius.card, padding: 16, gap: 12 },
  meaningContent: { gap: 10, paddingBottom: 4 },
  example: { fontStyle: "italic" },
  synonyms: { gap: 8, marginTop: 4 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fullEntry: { flexDirection: "row", alignItems: "center", gap: 2, alignSelf: "flex-start", marginTop: 4 },
  fullEntryText: { fontSize: 15, fontWeight: "800" },
  actions: { flexDirection: "row", gap: 12 },
  saveButton: { width: 56 },
  learnedButton: {
    flex: 1,
    height: 56,
    borderRadius: radius.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  learnedText: { fontSize: 17, fontWeight: "800" },

  stateCard: { flex: 1, borderRadius: radius.card, padding: 24 },
  centerFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  centerText: { textAlign: "center" },
  retry: { marginTop: 8, minWidth: 160 },
  bonusWord: { marginTop: 8, fontSize: 28, lineHeight: 34, fontWeight: "900" },
  bonusPos: { fontSize: 14, fontStyle: "italic" },
  bonusFooter: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },

  reviewFace: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  reviewTitle: { flex: 1, fontSize: 16, fontWeight: "800" },
  reviewMeta: { fontSize: 14, fontWeight: "700" },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    maxHeight: "75%",
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  historyList: { gap: 8, paddingBottom: 16 },
  historyItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: radius.card, padding: 16 },
  historyIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  historyWord: { fontSize: 17, fontWeight: "800" },
  historyTime: { fontSize: 12, marginTop: 4 },
});
