/**
 * Saved: words you kept to come back to, as a study list (design pass
 * 2026-12-13, option A). One hero offers a quiz on the saved words still to
 * learn; tabs filter by status; search narrows the list.
 */
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Container, HeroCard, Ledge, LedgeButton, Text } from "../../src/components";
import { heroText, ledge, radius, type } from "../../src/constants/design";
import { fontFor } from "../../src/constants/fonts";
import { useTheme } from "../../src/context/ThemeContext";
import { useAppStore } from "../../src/store/appStore";
import { Word } from "../../src/types";

type Filter = "all" | "toLearn" | "learned";

function FilterTab({ label, count, active, onPress }: {
  label: string;
  count: number;
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const ink = active ? "#FFFFFF" : colors.textHeading;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={`${label}, ${count}`}
      accessibilityState={{ selected: active }}
    >
      {({ pressed }) => (
        <Ledge tone={active ? "action" : "neutral"} depth={ledge.small} borderRadius={14} pressed={pressed} faceStyle={styles.filterFace}>
          <Text variant="plain" style={[styles.filterText, { color: ink }]}>
            {label} {count}
          </Text>
        </Ledge>
      )}
    </Pressable>
  );
}

function SavedRow({ word, learned, onPress }: { word: Word; learned: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${word.word}, ${word.partOfSpeech}. ${learned ? "Learned" : "To learn"}. Open word`}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface }, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <Text variant="plain" style={[styles.rowWord, { color: colors.textHeading }]} numberOfLines={1}>
          {word.word}
          {!!word.partOfSpeech && (
            <Text variant="plain" style={[styles.rowPos, { color: colors.textBody }]}>
              {"  "}
              {word.partOfSpeech}
            </Text>
          )}
        </Text>
        <Text variant="plain" style={[type.body, { color: colors.textBody }]} numberOfLines={1}>
          {word.definition}
        </Text>
      </View>
      {learned ? (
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
}

export default function SavedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { bookmarkedWords, learnedWords, endQuiz } = useAppStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // Learned ids are the bare, lower-case word; saved ids also carry the
  // category, so match on the word itself.
  const learnedSet = useMemo(
    () => new Set(learnedWords.map((w) => w.wordId.toLowerCase())),
    [learnedWords],
  );
  const isLearned = (w: Word) => learnedSet.has(w.word.toLowerCase());

  const toLearnCount = bookmarkedWords.filter((w) => !isLearned(w)).length;
  const learnedCount = bookmarkedWords.length - toLearnCount;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarkedWords.filter((w) => {
      const learned = learnedSet.has(w.word.toLowerCase());
      if (filter === "toLearn" && learned) return false;
      if (filter === "learned" && !learned) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.definition.toLowerCase().includes(q) ||
        w.partOfSpeech.toLowerCase().includes(q)
      );
    });
  }, [bookmarkedWords, learnedSet, filter, query]);

  const openWord = (word: string) => router.push(`/word/${encodeURIComponent(word.toLowerCase())}`);
  const practise = () => {
    endQuiz(); // a review quiz may still be open; start fresh on saved words
    router.push({ pathname: "/quiz", params: { scope: "saved" } });
  };

  const summary =
    bookmarkedWords.length === 0
      ? "Words you keep to come back to"
      : `${bookmarkedWords.length} ${bookmarkedWords.length === 1 ? "word" : "words"}` +
        (toLearnCount > 0 ? ` · ${toLearnCount} still to learn` : " · all learned");

  const title = (
    <View style={styles.titleBlock}>
      <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} accessibilityRole="header">
        Saved
      </Text>
      <Text variant="plain" style={[styles.summary, { color: colors.textBody }]}>
        {summary}
      </Text>
    </View>
  );

  if (bookmarkedWords.length === 0) {
    return (
      <Container padded={false}>
        <View style={styles.screen}>
          {title}
          <View style={[styles.empty, { backgroundColor: colors.surface }]}>
            <Ledge tone="action" depth={ledge.hero} borderRadius={24} faceStyle={styles.emptyIcon}>
              <Ionicons name="bookmark" size={40} color="#FFFFFF" />
            </Ledge>
            <Text variant="plain" style={[styles.emptyTitle, { color: colors.textHeading }]}>
              Nothing saved yet
            </Text>
            <Text variant="plain" style={[styles.emptyBody, { color: colors.textBody }]}>
              Tap the bookmark on any word to keep it here, then practise your saved words in a quick quiz.
            </Text>
            <LedgeButton title="Find words on Home" onPress={() => router.navigate("/")} style={styles.emptyButton} />
          </View>
        </View>
      </Container>
    );
  }

  const header = (
    <View style={styles.headerBlock}>
      {title}
      <HeroCard style={styles.heroFace}>
        <Text variant="plain" style={[type.cardTitle, styles.heroTitle]}>
          Practise your saved words
        </Text>
        <Text variant="plain" style={styles.heroSub}>
          {toLearnCount > 0
            ? `5 questions, starting with the ${toLearnCount === 1 ? "one" : toLearnCount} you haven’t learned yet`
            : "You’ve learned them all. A quick quiz keeps them fresh."}
        </Text>
        <LedgeButton
          title="Start the quiz"
          icon="play"
          tone="reward"
          height={52}
          onPress={practise}
          testID="practise-saved"
          style={styles.heroButton}
        />
      </HeroCard>

      <View style={styles.filters} accessibilityRole="tablist">
        <FilterTab label="All" count={bookmarkedWords.length} active={filter === "all"} onPress={() => setFilter("all")} />
        <FilterTab label="To learn" count={toLearnCount} active={filter === "toLearn"} onPress={() => setFilter("toLearn")} />
        <FilterTab label="Learned" count={learnedCount} active={filter === "learned"} onPress={() => setFilter("learned")} />
      </View>

      <View style={[styles.search, { backgroundColor: colors.surface }]}>
        <Ionicons name="search" size={20} color={colors.textBody} />
        <TextInput
          style={[styles.searchInput, { color: colors.textHeading, fontFamily: fontFor("600") }]}
          placeholder="Search saved words"
          maxFontSizeMultiplier={1.35}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="Search saved words"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery("")} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <Container padded={false}>
      <FlatList
        data={visible}
        keyExtractor={(w) => w.id}
        renderItem={({ item }) => (
          <SavedRow word={item} learned={isLearned(item)} onPress={() => openWord(item.word)} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text variant="plain" style={[styles.noMatch, { color: colors.textBody }]}>
            {query ? `No saved words match “${query.trim()}”.` : filter === "toLearn" ? "Nothing left to learn here." : "No learned words here yet."}
          </Text>
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </Container>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  screen: { flex: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 8 },
  headerBlock: { gap: 12, marginBottom: 4 },
  titleBlock: { gap: 0 },
  summary: { fontSize: 15, fontWeight: "700" },

  heroFace: { padding: 18, gap: 4 },
  heroTitle: { color: "#FFFFFF" },
  heroSub: { color: heroText.muted, fontSize: 15, lineHeight: 21 },
  heroButton: { marginTop: 12 },

  filters: { flexDirection: "row", gap: 8, marginTop: 4 },
  filterFace: { height: 40, paddingHorizontal: 14, justifyContent: "center" },
  filterText: { fontSize: 15, fontWeight: "800" },

  search: {
    height: 56,
    borderRadius: radius.button,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 0 },

  row: { borderRadius: radius.card, paddingVertical: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12 },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
  rowWord: { fontSize: 18, lineHeight: 24, fontWeight: "800" },
  rowPos: { fontSize: 13, fontWeight: "700" },
  check: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  toLearn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.chip },
  toLearnText: { fontSize: 12, fontWeight: "800" },
  noMatch: { fontSize: 15, textAlign: "center", paddingVertical: 24 },

  empty: { flex: 1, borderRadius: 24, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  emptyIcon: { width: 84, height: 84, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 22, fontWeight: "900", marginTop: 8 },
  emptyBody: { fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 280 },
  emptyButton: { marginTop: 8, minWidth: 220 },
});
