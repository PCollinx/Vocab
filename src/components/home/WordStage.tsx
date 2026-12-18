import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Burst, FloatUp, usePop } from "../Motion";
import { Ionicons } from "@expo/vector-icons";
import { Chip, HeroCard, LedgeButton, SectionLabel, SpeakerButton } from "../Ledge";
import { Text } from "../Text";
import { headwordSize, radius, type } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { Word } from "../../types";
import { cleanRelated } from "../../utils/wordFilter";

/**
 * The stage: one word, fixed size. The hero shows the headword; the white
 * card below scrolls when the entry is long, so switching words never moves
 * anything on screen.
 */
// Step the headword down for long words so it stays on one line. (iOS's
// adjustsFontSizeToFit mis-measures when the word changes in place.)
export function WordStage({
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
  const scrollRef = useRef<ScrollView>(null);
  const synonyms = cleanRelated(word.synonyms).slice(0, 4);
  const [learnTick, setLearnTick] = useState(0);
  const [saveTick, setSaveTick] = useState(0);
  const savePop = usePop(1.2);
  const wasSaved = useRef(saved);
  const wordRef = useRef(word.word);

  // Saving (not unsaving, not moving to a saved word) pops the bookmark.
  useEffect(() => {
    if (saved && !wasSaved.current && wordRef.current === word.word) {
      savePop.pop();
      setSaveTick((n) => n + 1);
    }
    wasSaved.current = saved;
    wordRef.current = word.word;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, word.word]);

  // A new word starts at the top of its card, and the scroll bar flashes so
  // a meaning that runs past the card (large text) shows there's more.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    const t = setTimeout(() => scrollRef.current?.flashScrollIndicators(), 300);
    return () => clearTimeout(t);
  }, [word.word]);

  return (
    <View style={styles.stage}>
      <HeroCard style={styles.heroFace}>
        <View style={styles.heroTop}>
          <View style={styles.heroWord}>
            <Text
              variant="plain"
              style={[type.headword, styles.white, headwordSize(word.word)]} maxFontSizeMultiplier={1}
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
          <SpeakerButton word={word.word} />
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
          <View style={styles.flex}>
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
              onPress={() => {
                setLearnTick((n) => n + 1);
                onLearn();
              }}
              testID="learn-button"
              accessibilityLabel={`I know this word: ${word.word}`}
            />
          )}
          <FloatUp trigger={learnTick} />
          </View>
          <Animated.View style={[styles.saveButton, savePop.style]}>
            <LedgeButton
              icon={saved ? "bookmark" : "bookmark-outline"}
              tone="action"
              onPress={onSave}
              testID="save-button"
              accessibilityLabel={saved ? `Remove ${word.word} from saved` : `Save ${word.word}`}
            />
            <Burst trigger={saveTick} count={8} distance={40} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  white: { color: "#FFFFFF" },
  pressed: { opacity: 0.75 },
  stage: { flex: 1, gap: 12 },
  heroFace: { paddingVertical: 18 },
  heroTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  heroWord: { flex: 1, minWidth: 0 },
  ipa: { fontSize: 17, marginTop: 2 },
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
});
