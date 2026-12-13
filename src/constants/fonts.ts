/**
 * Nunito, the app's one typeface.
 *
 * Each weight is its own font file, registered under its own family name, so
 * a style picks a weight by family, not by fontWeight (Android ignores
 * fontWeight on custom fonts). `fontFor` does that mapping; the shared Text
 * component applies it, so screens keep writing fontWeight as usual.
 */
import type { TextStyle } from "react-native";
import {
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_600SemiBold_Italic,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
} from "@expo-google-fonts/nunito";

export const fontFiles = {
  Nunito_400Regular,
  Nunito_400Regular_Italic,
  Nunito_500Medium,
  Nunito_600SemiBold,
  Nunito_600SemiBold_Italic,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
};

const UPRIGHT: Record<number, string> = {
  400: "Nunito_400Regular",
  500: "Nunito_500Medium",
  600: "Nunito_600SemiBold",
  700: "Nunito_700Bold",
  800: "Nunito_800ExtraBold",
  900: "Nunito_900Black",
};

const ITALIC: Record<number, string> = {
  400: "Nunito_400Regular_Italic",
  600: "Nunito_600SemiBold_Italic",
};

function weightNumber(weight: TextStyle["fontWeight"]): number {
  if (weight == null || weight === "normal") return 400;
  if (weight === "bold") return 700;
  const n = typeof weight === "number" ? weight : parseInt(weight, 10);
  if (Number.isNaN(n)) return 400;
  // Snap to a loaded weight: below 400 reads as regular.
  return Math.min(900, Math.max(400, Math.round(n / 100) * 100));
}

/** The Nunito family name for a weight (and italic, where a file exists). */
export function fontFor(weight?: TextStyle["fontWeight"], italic = false): string {
  const n = weightNumber(weight);
  if (italic) return ITALIC[n >= 600 ? 600 : 400];
  return UPRIGHT[n];
}
