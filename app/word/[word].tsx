import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import type { ComponentProps } from "react";
import { Text as AppText } from "../../src/components";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import { useTheme } from "../../src/context/ThemeContext";
import { useAppStore } from "../../src/store/appStore";
import { getWord } from "../../src/services/dictionaryApi";
import { amber, blue, green } from "../../src/constants";
import { Word, WordMeaning } from "../../src/types";
import { cleanRelated } from "../../src/utils/wordFilter";

const MAX_DEFINITIONS = 3;
const MAX_RELATED = 8;

/** The word's meanings, falling back to its primary definition for older cached entries. */
function meaningsOf(word: Word): WordMeaning[] {
  if (word.meanings?.length) {
    // The API lists each sense as its own entry; group them by part of speech.
    const byPos = new Map<string, WordMeaning>();
    for (const m of word.meanings) {
      const group = byPos.get(m.partOfSpeech);
      if (group) group.definitions = [...group.definitions, ...m.definitions];
      else byPos.set(m.partOfSpeech, { ...m });
    }
    return [...byPos.values()];
  }
  return [
    {
      partOfSpeech: word.partOfSpeech,
      definitions: [{ definition: word.definition, example: word.example }],
      synonyms: word.synonyms,
      antonyms: word.antonyms,
    },
  ];
}

// Nunito via the shared Text; this screen sets every style itself.
const Text = (props: ComponentProps<typeof AppText>) => <AppText variant="plain" {...props} />;

export default function WordScreen() {
  const { word: param } = useLocalSearchParams<{ word: string }>();
  const key = decodeURIComponent(String(param ?? "")).trim().toLowerCase();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const bookmarkedWords = useAppStore((s) => s.bookmarkedWords);
  const dailyWords = useAppStore((s) => s.dailyWords);
  const learnedWords = useAppStore((s) => s.learnedWords);
  const markWordLearned = useAppStore((s) => s.markWordLearned);
  const toggleBookmark = useAppStore((s) => s.toggleBookmark);

  const known = useMemo(
    () =>
      [...bookmarkedWords, ...dailyWords].find((w) => w.word.toLowerCase() === key) ?? null,
    // Only look up once per word; bookmarking it shouldn't refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const [word, setWord] = useState<Word | null>(known);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">(known ? "ready" : "loading");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (known) return;
    let cancelled = false;
    setStatus("loading");
    getWord(key)
      .then((result) => {
        if (cancelled) return;
        setWord(result);
        setStatus(result ? "ready" : "missing");
      })
      .catch(() => !cancelled && setStatus("missing"));
    return () => {
      cancelled = true;
    };
  }, [key, known, attempt]);

  const saved = bookmarkedWords.find((w) => w.word.toLowerCase() === key);
  const isLearned = learnedWords.some((w) => w.wordId === key);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  const openWord = (next: string) => router.push(`/word/${encodeURIComponent(next.toLowerCase())}`);

  const speak = () => {
    if (!word || isSpeaking) return;
    setIsSpeaking(true);
    const done = () => setIsSpeaking(false);
    Speech.speak(word.word, { language: "en", onDone: done, onStopped: done, onError: done });
  };

  const share = () => {
    if (!word) return;
    const example = word.example ? `\n“${word.example}”` : "";
    Share.share({ message: `${word.word} (${word.partOfSpeech}): ${word.definition}${example}\n\nvia WordWise` });
  };

  const toggleSaved = () => {
    // Remove the stored copy so its id matches; save the loaded word otherwise.
    if (saved) toggleBookmark(saved);
    else if (word) toggleBookmark(word);
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <RoundButton icon="chevron-back" label="Back" onPress={goBack} />
      {word && <RoundButton icon="share-outline" label={`Share ${word.word}`} onPress={share} />}
    </View>
  );

  if (status !== "ready" || !word) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {header}
        <View style={styles.centered}>
          {status === "loading" ? (
            <ActivityIndicator size="large" color={colors.primary} />
          ) : (
            <>
              <Ionicons name="book-outline" size={44} color={colors.textMuted} />
              <Text style={[styles.missingTitle, { color: colors.textHeading }]}>
                No entry for “{key}” yet
              </Text>
              <Text style={[styles.missingBody, { color: colors.textBody }]}>
                It isn’t in our dictionary, or the connection dropped. Try again, or head back to your words.
              </Text>
              <Pressable
                onPress={() => setAttempt((n) => n + 1)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  }

  const meanings = meaningsOf(word);
  const synonyms = cleanRelated(word.synonyms).slice(0, MAX_RELATED);
  const antonyms = cleanRelated(word.antonyms).slice(0, MAX_RELATED);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {header}

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroWord}>
              <Text style={styles.headword} accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1}>
                {word.word}
              </Text>
              {!!word.pronunciation && <Text style={styles.phonetic}>{word.pronunciation}</Text>}
            </View>
            <Pressable
              onPress={speak}
              accessibilityRole="button"
              accessibilityLabel={`Play pronunciation of ${word.word}`}
              style={({ pressed }) => [styles.speakButton, pressed && styles.pressed]}
            >
              <Ionicons name={isSpeaking ? "volume-high" : "volume-medium-outline"} size={24} color={blue[600]} />
            </Pressable>
          </View>
          <View style={styles.tags}>
            <Text style={styles.tag}>{word.partOfSpeech}</Text>
            <Text style={[styles.tag, styles.difficultyTag]}>{word.difficulty}</Text>
            <Text style={styles.tag}>{word.category}</Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {meanings.map((meaning, i) => (
            <View key={`${meaning.partOfSpeech}-${i}`} style={styles.meaning}>
              {i > 0 && <View style={[styles.divider, { backgroundColor: colors.background }]} />}
              <Text style={[styles.sectionLabel, { color: colors.primaryLightText }]}>
                {meaning.partOfSpeech.toUpperCase()}
              </Text>
              {meaning.definitions.slice(0, MAX_DEFINITIONS).map((d, j) => (
                <View key={j} style={styles.definitionRow}>
                  <View style={[styles.number, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.numberText, { color: colors.primaryLightText }]}>{j + 1}</Text>
                  </View>
                  <View style={styles.definitionText}>
                    <Text style={[styles.definition, { color: colors.textHeading }]}>{d.definition}</Text>
                    {!!d.example && (
                      <Text style={[styles.example, { color: colors.textBody }]}>“{d.example}”</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          ))}
        </View>

        {(synonyms.length > 0 || antonyms.length > 0) && (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <RelatedWords
              title="SYNONYMS"
              words={synonyms}
              labelColor={colors.correctLightText}
              chipBackground={colors.correctLight}
              chipText={colors.correctLightText}
              onPress={openWord}
            />
            <RelatedWords
              title="ANTONYMS"
              words={antonyms}
              labelColor={colors.wrongLightText}
              chipBackground={colors.wrongLight}
              chipText={colors.wrongLightText}
              onPress={openWord}
            />
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.actionBar,
          { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <Pressable
          onPress={() => markWordLearned(word.word)}
          disabled={isLearned}
          accessibilityRole="button"
          accessibilityLabel={isLearned ? "Learned" : "I know this word"}
          accessibilityState={{ disabled: isLearned }}
          style={({ pressed }) => [
            styles.learnButton,
            isLearned && { backgroundColor: colors.correctLight, shadowOpacity: 0 },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="checkmark" size={22} color={isLearned ? colors.correctLightText : "#FFFFFF"} />
          <Text style={[styles.learnText, isLearned && { color: colors.correctLightText }]}>
            {isLearned ? "Learned" : "I know this word"}
          </Text>
        </Pressable>
        <Pressable
          onPress={toggleSaved}
          accessibilityRole="button"
          accessibilityLabel={saved ? "Remove from saved" : "Save word"}
          style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}
        >
          <Ionicons name={saved ? "bookmark" : "bookmark-outline"} size={22} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

function RoundButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.roundButton, { backgroundColor: colors.surface }, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={colors.textHeading} />
    </Pressable>
  );
}

function RelatedWords(props: {
  title: string;
  words: string[];
  labelColor: string;
  chipBackground: string;
  chipText: string;
  onPress: (word: string) => void;
}) {
  if (!props.words.length) return null;
  return (
    <View style={styles.related}>
      <Text style={[styles.sectionLabel, { color: props.labelColor }]}>{props.title}</Text>
      <View style={styles.chips}>
        {props.words.map((w) => (
          <Pressable
            key={w}
            onPress={() => props.onPress(w)}
            accessibilityRole="link"
            accessibilityLabel={`Open ${w}`}
            style={({ pressed }) => [styles.chip, { backgroundColor: props.chipBackground }, pressed && styles.pressed]}
          >
            <Text style={[styles.chipText, { color: props.chipText }]}>{w}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.75, transform: [{ translateY: 2 }] },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  missingTitle: { fontSize: 20, fontWeight: "800", textAlign: "center" },
  missingBody: { fontSize: 16, textAlign: "center", lineHeight: 22 },
  retryButton: {
    marginTop: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: blue[600],
    shadowColor: blue[800],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  retryText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 },

  hero: {
    backgroundColor: blue[600],
    borderRadius: 24,
    padding: 20,
    paddingTop: 22,
    shadowColor: blue[800],
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroWord: { flex: 1 },
  headword: { color: "#FFFFFF", fontSize: 46, lineHeight: 50, fontWeight: "800", letterSpacing: -0.8 },
  phonetic: { color: "#FFFFFF", fontSize: 17, marginTop: 4 },
  speakButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: blue[200],
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  tag: {
    color: "#FFFFFF",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 5,
    fontSize: 13,
    fontWeight: "700",
  },
  difficultyTag: { backgroundColor: amber[100], color: amber[800] },

  card: { borderRadius: 20, paddingHorizontal: 18, paddingVertical: 16, gap: 14 },
  meaning: { gap: 12 },
  divider: { height: 1, marginBottom: 2 },
  sectionLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  definitionRow: { flexDirection: "row", gap: 12 },
  number: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 1 },
  numberText: { fontSize: 13, fontWeight: "800" },
  definitionText: { flex: 1, gap: 4 },
  definition: { fontSize: 17, lineHeight: 23, fontWeight: "600" },
  example: { fontSize: 15, lineHeight: 21, fontStyle: "italic" },

  related: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, minHeight: 36, justifyContent: "center" },
  chipText: { fontSize: 15, fontWeight: "700" },

  actionBar: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  learnButton: {
    flex: 1,
    height: 56,
    borderRadius: 18,
    backgroundColor: green[600],
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: green[800],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  learnText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  saveButton: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: blue[400],
    alignItems: "center",
    justifyContent: "center",
    shadowColor: blue[600],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
});
