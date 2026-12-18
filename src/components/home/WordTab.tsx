import { useEffect, useRef } from "react";
import { Animated, LayoutChangeEvent, Pressable, StyleSheet } from "react-native";
import { PopIn, usePop } from "../Motion";
import { Ionicons } from "@expo/vector-icons";
import { Ledge } from "../Ledge";
import { Text } from "../Text";
import { ledge } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";

/** One word in Home's tab row: green with a tick once learned, blue when open. */
export function WordTab({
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
  const { style: popStyle, pop } = usePop(1.18);
  const wasLearned = useRef(learned);
  useEffect(() => {
    if (learned && !wasLearned.current) pop();
    wasLearned.current = learned;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learned]);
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
        <Animated.View style={popStyle}>
        <Ledge tone={tone} depth={ledge.small} borderRadius={14} pressed={pressed} faceStyle={styles.tabFace}>
          {learned && <PopIn><Ionicons name="checkmark" size={16} color={ink} /></PopIn>}
          <Text variant="plain" style={[styles.tabText, { color: ink }]}>
            {word}
          </Text>
        </Ledge>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabFace: { height: 40, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 5 },
  tabText: { fontSize: 16, fontWeight: "800" },
});
