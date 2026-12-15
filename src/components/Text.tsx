import React from "react";
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
  TextStyle,
} from "react-native";
import { useTheme } from "../context/ThemeContext";
import { textStyles } from "../constants/typography";
import { fontFor } from "../constants/fonts";

type TextVariant = keyof typeof textStyles;
type TextColor =
  | "heading"
  | "body"
  | "muted"
  | "primary"
  | "accent"
  | "correct"
  | "wrong"
  | "white";

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: TextColor;
  center?: boolean;
  children: React.ReactNode;
}

export const Text: React.FC<TextProps> = ({
  variant = "body",
  color = "body",
  center = false,
  style,
  children,
  ...props
}) => {
  const { colors } = useTheme();

  const colorMap: Record<TextColor, string> = {
    heading: colors.textHeading,
    body: colors.textBody,
    muted: colors.textMuted,
    primary: colors.primary,
    accent: colors.accent,
    correct: colors.correct,
    wrong: colors.wrong,
    white: colors.white,
  };

  const variantStyle = textStyles[variant] as TextStyle;
  const textColor = colorMap[color];

  // Nunito ships one file per weight, so turn fontWeight/fontStyle into the
  // matching family. A style that names its own fontFamily is left alone.
  const flat = StyleSheet.flatten([variantStyle, style]) ?? {};
  const fontStyle: TextStyle = flat.fontFamily
    ? {}
    : {
        fontFamily: fontFor(flat.fontWeight, flat.fontStyle === "italic"),
        fontWeight: "normal",
        fontStyle: "normal",
      };

  return (
    <RNText
      maxFontSizeMultiplier={maxFontSizeMultiplier(flat.fontSize)}
      style={[
        variantStyle,
        { color: textColor },
        center && styles.center,
        style,
        fontStyle,
      ]}
      {...props}
    >
      {children}
    </RNText>
  );
};

/**
 * How far text may grow with the phone's text size: body text up to 1.35x,
 * big display text (headwords, screen titles) less, so layouts reflow rather
 * than break. A caller can still pass its own maxFontSizeMultiplier.
 */
export function maxFontSizeMultiplier(fontSize?: number): number {
  const size = fontSize ?? 17;
  if (size >= 28) return 1.15;
  if (size >= 22) return 1.25;
  return 1.35;
}

const styles = StyleSheet.create({
  center: {
    textAlign: "center",
  },
});
