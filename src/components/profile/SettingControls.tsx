/** The building blocks of Profile's settings cards. */
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Ledge } from "../Ledge";
import { Text } from "../Text";
import { blue } from "../../constants";
import { useTheme } from "../../context/ThemeContext";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** A coloured icon tile, as used at the start of each settings row. */
export function IconTile({ icon, bg, fg }: { icon: IconName; bg: string; fg: string }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={19} color={fg} />
    </View>
  );
}

/** One row in a settings card. Pressable when given onPress. */
export function SettingRow({
  icon, iconBg, iconFg, label, sub, right, onPress, first, danger, testID, accessibilityLabel,
}: {
  icon: IconName;
  iconBg: string;
  iconFg: string;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  danger?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <IconTile icon={icon} bg={iconBg} fg={iconFg} />
      <View style={styles.rowText}>
        <Text variant="plain" style={[styles.rowLabel, { color: danger ? colors.wrong : colors.textHeading }]}>{label}</Text>
        {!!sub && <Text variant="plain" style={[styles.rowSub, { color: colors.textBody }]}>{sub}</Text>}
      </View>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={16} color={danger ? colors.wrong : colors.textMuted} />}
    </>
  );
  const rowStyle = [styles.row, !first && { borderTopWidth: 1.5, borderTopColor: colors.border }];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** Pick one of a few options; the chosen one sits raised on a white ledge. */
export function Segmented<T extends string | number>({
  options, value, onChange, label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.background }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${label}: ${o.label}`}
            style={styles.segmentItem}
          >
            {active ? (
              <Ledge tone="neutral" depth={2} borderRadius={11} faceStyle={styles.segmentFace}>
                <Text variant="plain" style={[styles.segmentText, { color: colors.textHeading }]}>{o.label}</Text>
              </Ledge>
            ) : (
              <View style={styles.segmentFace}>
                <Text variant="plain" style={[styles.segmentText, { color: colors.textBody }]}>{o.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small raised square − / + button for the goal stepper. */
export function StepButton({ icon, onPress, disabled, label }: { icon: IconName; onPress: () => void; disabled: boolean; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      {({ pressed }) => (
        <Ledge tone="neutral" depth={3} borderRadius={11} pressed={pressed && !disabled} faceStyle={[styles.stepFace, { borderColor: colors.border }]} style={disabled && styles.disabled}>
          <Ionicons name={icon} size={18} color={blue[600]} />
        </Ledge>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 60 },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 17, fontWeight: "800" },
  rowSub: { fontSize: 13, fontWeight: "700" },
  iconTile: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepFace: { width: 34, height: 31, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: 11 },
  segment: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 14 },
  segmentItem: { flex: 1 },
  segmentFace: { height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11 },
  segmentText: { fontSize: 15, fontWeight: "800" },
});
