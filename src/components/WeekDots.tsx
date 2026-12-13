import { View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { blue } from "../constants";
import { heroText } from "../constants/design";
import { localDateKey } from "../utils/date";
import { currentWeekKeys, dayStatus } from "../utils/progressStats";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DOT = 34;
const LEDGE = 3;

interface WeekDotsProps {
  /** Words learned per local day key. */
  counts: Map<string, number>;
  goal: number;
}

/**
 * This week's days against the daily goal, drawn for a blue background.
 * Goal days are raised white tiles with a tick; other past days and today
 * show how many words were learned. Every dot keeps the same outer size.
 */
export function WeekDots({ counts, goal }: WeekDotsProps) {
  const now = new Date();
  const todayKey = localDateKey(now);

  return (
    <View style={styles.row}>
      {currentWeekKeys(now).map((key, i) => {
        const count = counts.get(key) ?? 0;
        const status = dayStatus(key, todayKey, count, goal);
        const isToday = key === todayKey;
        const label =
          `${DAY_NAMES[i]}${isToday ? ", today" : ""}: ` +
          (status === "future" ? "to come" : `${count} ${count === 1 ? "word" : "words"}${status === "goal" ? ", goal met" : ""}`);

        let dot;
        if (status === "goal") {
          dot = (
            <View style={styles.metLedge}>
              <View style={[styles.dot, styles.met]}>
                <Ionicons name="checkmark" size={18} color={blue[600]} />
              </View>
            </View>
          );
        } else {
          const look = isToday ? styles.today : status === "some" ? styles.some : status === "future" ? styles.future : styles.none;
          dot = (
            <View style={[styles.dot, look]}>
              {(isToday || status === "some") && <Text style={styles.count}>{count}</Text>}
            </View>
          );
        }

        return (
          <View key={key} style={styles.day} accessible accessibilityLabel={label}>
            <View style={styles.slot}>{dot}</View>
            <Text style={styles.letter}>{WEEK_LETTERS[i]}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: 6, width: 40 },
  slot: { height: DOT + LEDGE, justifyContent: "flex-start" },
  letter: { color: heroText.muted, fontSize: 12, fontWeight: "800" },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: "center", justifyContent: "center" },
  metLedge: { borderRadius: DOT / 2, paddingBottom: LEDGE, backgroundColor: blue[200] },
  met: { backgroundColor: "#FFFFFF" },
  today: { borderWidth: 2, borderColor: "#FFFFFF", borderStyle: "dashed" },
  some: { backgroundColor: "rgba(255,255,255,0.28)" },
  none: { borderWidth: 2, borderColor: "rgba(255,255,255,0.35)" },
  future: { borderWidth: 2, borderColor: "rgba(255,255,255,0.2)" },
  count: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
});
