import { LayoutChangeEvent, Pressable, StyleSheet } from "react-native";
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

const styles = StyleSheet.create({
  tabFace: { height: 40, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 5 },
  tabText: { fontSize: 16, fontWeight: "800" },
});
