/**
 * Pick the first reminder's time: an hour grid and four minute choices,
 * all visible at once so there's nothing to scroll.
 */
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FormSheet } from "../Field";
import { LedgeButton, SectionLabel } from "../Ledge";
import { Text } from "../Text";
import { radius, tones } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 15, 30, 45];
const pad = (n: number) => String(n).padStart(2, "0");

export function ReminderTimeSheet({
  visible, value, onClose, onSave,
}: {
  visible: boolean;
  /** "HH:MM" */
  value: string;
  onClose: () => void;
  onSave: (time: string) => void;
}) {
  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(0);

  const load = () => {
    const [h, m] = value.split(":").map(Number);
    setHour(h);
    setMinute(MINUTES.includes(m) ? m : 0);
  };

  return (
    <FormSheet visible={visible} onClose={onClose} onShow={load} title="First reminder" sub="The rest follow at the interval you chose.">
      <SectionLabel>Hour</SectionLabel>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {HOURS.map((h) => (
          <Tile key={h} label={pad(h)} a11y={`${pad(h)} hundred`} selected={hour === h} onPress={() => setHour(h)} style={styles.hour} />
        ))}
      </View>
      <SectionLabel>Minute</SectionLabel>
      <View style={styles.row} accessibilityRole="radiogroup">
        {MINUTES.map((m) => (
          <Tile key={m} label={`:${pad(m)}`} a11y={`${m} minutes past`} selected={minute === m} onPress={() => setMinute(m)} style={styles.minute} />
        ))}
      </View>
      <LedgeButton title={`Remind me at ${pad(hour)}:${pad(minute)}`} onPress={() => { onSave(`${pad(hour)}:${pad(minute)}`); onClose(); }} />
    </FormSheet>
  );
}

function Tile({ label, a11y, selected, onPress, style }: { label: string; a11y: string; selected: boolean; onPress: () => void; style: object }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.tile,
        style,
        { backgroundColor: selected ? tones.action.face : colors.surface, borderColor: selected ? tones.action.ledge : colors.border },
        pressed && styles.pressed,
      ]}
    >
      <Text variant="plain" style={[styles.tileText, { color: selected ? "#FFFFFF" : colors.textHeading }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: -6 },
  row: { flexDirection: "row", gap: 8, marginTop: -6 },
  tile: { height: 44, borderRadius: radius.tile - 4, borderWidth: 2, borderBottomWidth: 4, alignItems: "center", justifyContent: "center" },
  hour: { width: "14.6%", flexGrow: 1 },
  minute: { flex: 1 },
  tileText: { fontSize: 16, fontWeight: "900" },
  pressed: { opacity: 0.75 },
});
