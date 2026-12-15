import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Ledge } from "../Ledge";
import { Text } from "../Text";
import { amber, blue } from "../../constants";
import { useTheme } from "../../context/ThemeContext";
import { Badge } from "../../utils/badges";

/** One badge: gold when earned, dashed while in progress, a lock otherwise. */
export function BadgeTile({ badge }: { badge: Badge }) {
  const { colors, isDark } = useTheme();
  const meta = badge.state === "earned" ? "Earned" : badge.state === "locked" ? "Locked" : `${badge.current} / ${badge.target}`;
  let face;
  if (badge.state === "earned") {
    face = (
      <Ledge tone="reward" depth={4} borderRadius={27} faceStyle={styles.badgeFace}>
        <Text variant="plain" style={[styles.badgeMark, { color: amber[900] }]}>{badge.mark}</Text>
      </Ledge>
    );
  } else if (badge.state === "progress") {
    face = (
      <View style={[styles.badgeFace, styles.badgeDashed, { borderColor: isDark ? blue[400] : blue[200], backgroundColor: colors.surface }]}>
        <Text variant="plain" style={[styles.badgeMark, { color: colors.primaryLightText }]}>{badge.mark}</Text>
      </View>
    );
  } else {
    face = (
      <View style={[styles.badgeFace, { backgroundColor: colors.background }]}>
        <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
      </View>
    );
  }
  return (
    <View style={styles.badge} accessible accessibilityLabel={`${badge.label}: ${meta}`}>
      <View style={styles.badgeSlot}>{face}</View>
      <Text variant="plain" style={[styles.badgeLabel, { color: colors.textHeading }]} numberOfLines={2}>{badge.label}</Text>
      <Text variant="plain" style={[styles.badgeMeta, { color: colors.textBody }]}>{meta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flex: 1, alignItems: "center", gap: 4 },
  badgeSlot: { height: 58, justifyContent: "flex-start" },
  badgeFace: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  badgeDashed: { borderWidth: 2, borderStyle: "dashed" },
  badgeMark: { fontSize: 18, fontWeight: "900" },
  badgeLabel: { fontSize: 12, fontWeight: "800", textAlign: "center" },
  badgeMeta: { fontSize: 11, fontWeight: "700" },
});
