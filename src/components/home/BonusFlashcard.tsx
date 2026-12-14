import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, StyleSheet, View } from "react-native";
import { Chip } from "../Ledge";
import { Text } from "../Text";
import { type } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { randomBonusCard } from "../../data/bonusFlashcards";

/** Shown in Home's stage while today's words load: a bonus word to read meanwhile. */
export function BonusFlashcard() {
  const { colors } = useTheme();
  const [card] = useState(() => randomBonusCard());
  const [fade] = useState(() => new Animated.Value(0));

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

const styles = StyleSheet.create({
  centerFill: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  centerText: { textAlign: "center" },
  bonusWord: { marginTop: 8, fontSize: 28, lineHeight: 34, fontWeight: "900" },
  bonusPos: { fontSize: 14, fontStyle: "italic" },
  bonusFooter: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
});
