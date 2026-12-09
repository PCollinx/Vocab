import { View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { blue, spacing } from "../constants";
import { localDateKey } from "../utils/date";
import { currentWeekKeys, dayStatus } from "../utils/progressStats";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DOT = 34;

interface WeekDotsProps {
  /** Words learned per local day key. */
  counts: Map<string, number>;
  goal: number;
}

/** This week's days against the daily goal, drawn for a blue background. */
export function WeekDots({ counts, goal }: WeekDotsProps) {
  const now = new Date();
  const todayKey = localDateKey(now);

  return (
    <View style={styles.row}>
      {currentWeekKeys(now).map((key, i) => {
        const status = dayStatus(key, todayKey, counts.get(key) ?? 0, goal);
        const dot =
          status === "goal" ? styles.met
          : key === todayKey ? styles.today
          : status === "future" ? styles.future
          : status === "some" ? styles.some
          : styles.none;
        return (
          <View key={key} style={styles.day}>
            <View style={[styles.dot, dot]}>
              {status === "goal" && <Ionicons name="checkmark" size={18} color={blue[600]} />}
            </View>
            <Text style={styles.letter}>{WEEK_LETTERS[i]}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: spacing[1] },
  letter: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: "center", justifyContent: "center" },
  met: { backgroundColor: "#FFFFFF" },
  today: { backgroundColor: "rgba(255,255,255,0.35)", borderWidth: 3, borderColor: "#FFFFFF" },
  some: { backgroundColor: "rgba(255,255,255,0.35)" },
  none: { borderWidth: 2, borderColor: "rgba(255,255,255,0.5)" },
  future: { borderWidth: 2, borderColor: "rgba(255,255,255,0.5)", borderStyle: "dashed" },
});
