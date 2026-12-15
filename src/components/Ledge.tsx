/**
 * Building blocks of the WordWise design language (see constants/design.ts).
 *
 * The ledge is drawn as a darker layer under the face, not as a shadow, so it
 * looks the same on iOS and Android. Pressing sinks the face into the ledge
 * while the outer box keeps its height, so nothing around it moves.
 */
import React, { ReactNode, useState } from "react";
import * as Speech from "expo-speech";
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { useTheme } from "../context/ThemeContext";
import { heroText, ledge as ledgeDepth, neutralTone, radius, Tone, tones, type } from "../constants/design";

type IconName = keyof typeof Ionicons.glyphMap;

function useTone(tone: Tone) {
  const { colors } = useTheme();
  return tone === "neutral" ? neutralTone(colors) : tones[tone];
}

interface LedgeProps {
  tone?: Tone;
  depth?: number;
  borderRadius?: number;
  pressed?: boolean;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** A face sitting on a solid ledge. `pressed` sinks it. */
export function Ledge({
  tone = "action",
  depth = ledgeDepth.button,
  borderRadius = radius.button,
  pressed = false,
  style,
  faceStyle,
  children,
}: LedgeProps) {
  const t = useTone(tone);
  const sink = pressed ? depth - 1 : 0;
  return (
    <View
      style={[
        { backgroundColor: t.ledge, borderRadius, paddingBottom: depth - sink, marginTop: sink },
        style,
      ]}
    >
      <View style={[{ backgroundColor: t.face, borderRadius }, faceStyle]}>{children}</View>
    </View>
  );
}

interface LedgeButtonProps {
  title?: string;
  icon?: IconName;
  tone?: Tone;
  /** Total height including the ledge. */
  height?: number;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Text and icon colour, when the tone's default doesn't fit. */
  color?: string;
}

/** The standard pressable: a rounded-square button on a ledge. */
export function LedgeButton({
  title,
  icon,
  tone = "action",
  height = 56,
  onPress,
  disabled,
  accessibilityLabel,
  testID,
  style,
  color,
}: LedgeButtonProps) {
  const t = useTone(tone);
  const ink = color ?? t.text;
  const depth = ledgeDepth.button;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      style={style}
    >
      {({ pressed }) => (
        <Ledge
          tone={tone}
          depth={depth}
          pressed={pressed && !disabled}
          faceStyle={[styles.buttonFace, { minHeight: height - depth }]}
        >
          {icon && <Ionicons name={icon} size={title ? 20 : 22} color={ink} />}
          {!!title && (
            <Text variant="plain" style={[styles.buttonText, { color: ink }]} numberOfLines={1}>
              {title}
            </Text>
          )}
        </Ledge>
      )}
    </Pressable>
  );
}

/** The one dark-blue card per screen that carries the key content. */
export function HeroCard({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return (
    <Ledge tone="hero" depth={ledgeDepth.hero} borderRadius={radius.hero} faceStyle={[styles.heroFace, style]}>
      {children}
    </Ledge>
  );
}

type ChipTone = "correct" | "wrong" | "primary" | "reward" | "onHero" | "difficulty";

/** A fully round label; pressable when given onPress. */
export function Chip({
  label,
  tone = "primary",
  onPress,
  accessibilityLabel,
  icon,
}: {
  label: string;
  tone?: ChipTone;
  onPress?: () => void;
  accessibilityLabel?: string;
  icon?: ReactNode;
}) {
  const { colors } = useTheme();
  const palette: Record<ChipTone, { bg: string; fg: string }> = {
    correct: { bg: colors.correctLight, fg: colors.correctLightText },
    wrong: { bg: colors.wrongLight, fg: colors.wrongLightText },
    primary: { bg: colors.primaryLight, fg: colors.primaryLightText },
    reward: { bg: colors.streakLight, fg: colors.streakLightText },
    onHero: { bg: heroText.chip, fg: "#FFFFFF" },
    difficulty: { bg: heroText.difficultyBg, fg: heroText.difficultyText },
  };
  const { bg, fg } = palette[tone];
  const body = (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      {icon}
      <Text variant="plain" style={[styles.chipText, { color: fg }]}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {body}
    </Pressable>
  );
}

/** Bold, spaced-out caps label above a section. */
export function SectionLabel({ children, color }: { children: string; color?: string }) {
  const { colors } = useTheme();
  return (
    <Text variant="plain" style={[type.label, { color: color ?? colors.primaryLightText }]}>
      {children.toUpperCase()}
    </Text>
  );
}

/** A 44 px round icon button on the screen background (back, share, bell). */
export function RoundButton({
  icon,
  label,
  onPress,
  badge,
  face,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: boolean;
  /** Face colour when it sits on a card rather than the page. */
  face?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: face ?? colors.surface }, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={21} color={colors.textHeading} />
      {badge && <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: face ?? colors.surface }]} />}
    </Pressable>
  );
}

/** The white round speaker on a hero card; says the word aloud. */
export function SpeakerButton({ word }: { word: string }) {
  const [speaking, setSpeaking] = useState(false);
  const speak = () => {
    if (speaking) return;
    setSpeaking(true);
    const done = () => setSpeaking(false);
    Speech.speak(word, { language: "en", onDone: done, onStopped: done, onError: done });
  };
  return (
    <Pressable onPress={speak} accessibilityRole="button" accessibilityLabel={`Play pronunciation of ${word}`}>
      {({ pressed }) => (
        <View
          style={[
            styles.speakLedge,
            { paddingBottom: pressed ? 1 : ledgeDepth.small, marginTop: pressed ? ledgeDepth.small - 1 : 0 },
          ]}
        >
          <View style={styles.speakFace}>
            <Ionicons name={speaking ? "volume-high" : "volume-medium-outline"} size={24} color={heroText.speakerIcon} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  speakLedge: { backgroundColor: heroText.speakerLedge, borderRadius: 26 },
  speakFace: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  buttonFace: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8, // large text grows the button instead of clipping
  },
  buttonText: { fontSize: 17, fontWeight: "800" },
  heroFace: { padding: 20 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radius.chip,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { fontSize: 14, fontWeight: "800" },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 9, right: 10, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  pressed: { opacity: 0.75 },
});
