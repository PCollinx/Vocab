import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import type { ComponentProps } from "react";
import { HeroCard, LedgeButton, SpeakerButton, Text as AppText } from "../../src/components";
import { headwordSize, type } from "../../src/constants/design";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/context/ThemeContext";
import { useAppStore } from "../../src/store/appStore";
import { getWord, lastLookupWasOffline } from "../../src/services/dictionaryApi";
import { amber } from "../../src/constants";
import { Word, WordMeaning } from "../../src/types";
import { cleanRelated } from "../../src/utils/wordFilter";
import { feedback } from "../../src/utils/feedback";
import { StrengthBars, strengthLine } from "../../src/components/Memory";
import { FloatUp, PopIn } from "../../src/components/Motion";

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
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "offline">(known ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const [justLearned, setJustLearned] = useState(0);

  // A new word in the same screen starts over (React's "adjust state when a
  // prop changes" pattern, done during render rather than in an effect).
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key) {
    setShownKey(key);
    setWord(known);
    setStatus(known ? "ready" : "loading");
  }

  const retry = () => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (known) return;
    let cancelled = false;
    getWord(key)
      .then((result) => {
        if (cancelled) return;
        setWord(result);
        setStatus(result ? "ready" : lastLookupWasOffline() ? "offline" : "missing");
      })
      .catch(() => !cancelled && setStatus(lastLookupWasOffline() ? "offline" : "missing"));
    return () => {
      cancelled = true;
    };
  }, [key, known, attempt]);

  const saved = bookmarkedWords.find((w) => w.word.toLowerCase() === key);
  const progress = learnedWords.find((w) => w.wordId === key);
  const isLearned = !!progress;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));
  const openWord = (next: string) => router.push(`/word/${encodeURIComponent(next.toLowerCase())}`);

  const share = () => {
    if (!word) return;
    const example = word.example ? `\n“${word.example}”` : "";
    Share.share({ message: `${word.word} (${word.partOfSpeech}): ${word.definition}${example}\n\nvia WordWise` });
  };

  const toggleSaved = () => {
    feedback.save(!saved);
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
              <Ionicons name={status === "offline" ? "cloud-offline-outline" : "book-outline"} size={44} color={colors.textMuted} />
              <Text style={[styles.missingTitle, { color: colors.textHeading }]}>
                {status === "offline" ? `“${key}” needs a connection` : `No entry for “${key}” yet`}
              </Text>
              <Text style={[styles.missingBody, { color: colors.textBody }]}>
                {status === "offline"
                  ? "Your daily words work offline, but this one isn’t stored on your phone. Connect to the internet and try again."
                  : "It isn’t in our dictionary yet. Head back to your words, or try again later."}
              </Text>
              <LedgeButton title="Try again" onPress={retry} style={styles.retry} />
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
        <HeroCard style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroWord}>
              <Text style={[type.headword, styles.headword, headwordSize(word.word)]} maxFontSizeMultiplier={1} accessibilityRole="header" numberOfLines={1}>
                {word.word}
              </Text>
              {!!word.pronunciation && <Text style={styles.phonetic}>{word.pronunciation}</Text>}
            </View>
            <SpeakerButton word={word.word} />
          </View>
          <View style={styles.tags}>
            <Text style={styles.tag}>{word.partOfSpeech}</Text>
            <Text style={[styles.tag, styles.difficultyTag]}>{word.difficulty}</Text>
            <Text style={styles.tag}>{word.category}</Text>
          </View>
        </HeroCard>

        {progress && (() => {
          const line = strengthLine(progress);
          return (
            <View
              style={[styles.card, styles.strength, { backgroundColor: colors.surface }]}
              accessible
              accessibilityLabel={`${line.title}, ${line.detail}`}
              testID="word-strength"
            >
              <StrengthBars word={progress} size="large" />
              <View style={styles.strengthText}>
                <Text style={[styles.strengthTitle, { color: colors.textHeading }]}>{line.title}</Text>
                <Text style={[styles.strengthDetail, { color: colors.textBody }]}>{line.detail}</Text>
              </View>
            </View>
          );
        })()}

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
        {isLearned ? (
          <View
            style={[styles.learned, { backgroundColor: colors.correctLight }]}
            accessible
            accessibilityLabel="Learned"
          >
            {justLearned > 0 ? (
              <PopIn><Ionicons name="checkmark" size={22} color={colors.correctLightText} /></PopIn>
            ) : (
              <Ionicons name="checkmark" size={22} color={colors.correctLightText} />
            )}
            <Text style={[styles.learnedText, { color: colors.correctLightText }]}>Learned</Text>
            <FloatUp trigger={justLearned} />
          </View>
        ) : (
          <LedgeButton
            title="I know this word"
            icon="checkmark"
            tone="success"
            onPress={() => {
              feedback.learn();
              setJustLearned((n) => n + 1);
              markWordLearned(word.word);
            }}
            style={styles.learnButton}
          />
        )}
        <LedgeButton
          icon={saved ? "bookmark" : "bookmark-outline"}
          onPress={toggleSaved}
          accessibilityLabel={saved ? "Remove from saved" : "Save word"}
          style={styles.saveButton}
        />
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
  retry: { marginTop: 8, alignSelf: "stretch" },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24, gap: 14 },

  hero: { padding: 20, paddingTop: 22 },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroWord: { flex: 1 },
  headword: { color: "#FFFFFF" },
  phonetic: { color: "#FFFFFF", fontSize: 17, marginTop: 4 },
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
  strength: { flexDirection: "row", alignItems: "center" },
  strengthText: { flex: 1, gap: 2 },
  strengthTitle: { fontSize: 18, lineHeight: 24, fontWeight: "900" },
  strengthDetail: { fontSize: 15, lineHeight: 20, fontWeight: "600" },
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
  learnButton: { flex: 1 },
  learned: { flex: 1, height: 56, borderRadius: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  learnedText: { fontSize: 18, fontWeight: "800" },
  saveButton: { width: 56 },
});
