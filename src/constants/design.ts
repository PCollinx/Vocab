/**
 * WordWise design language (agreed 2026-12-13, taken from the word page).
 *
 * - Chunky and pressable: anything tappable sits on a solid ledge and sinks
 *   into it when pressed (see LedgeButton).
 * - One hero per screen: a dark-blue card carries the key thing (HeroCard).
 * - Bold type, few sizes: the `type` styles below, in Nunito.
 * - Colour has a job: blue moves you on, green is learned/correct, amber is
 *   streaks and rewards, coral is wrong/opposite.
 * - Layout never jumps: regions keep their size; long content scrolls inside.
 */
import type { TextStyle } from "react-native";
import { amber, blue, coral, green } from "./colors";

export const radius = {
  hero: 24,
  card: 20,
  button: 18,
  tile: 16,
  chip: 999,
} as const;

/** Ledge depth in px: the solid edge under a pressable or a hero. */
export const ledge = {
  hero: 5,
  button: 4,
  small: 3,
} as const;

/** Face and ledge colours for each pressable tone. Same in light and dark. */
export const tones = {
  action: { face: blue[400], ledge: blue[600], text: "#FFFFFF" },
  hero: { face: blue[600], ledge: blue[800], text: "#FFFFFF" },
  success: { face: green[600], ledge: green[800], text: "#FFFFFF" },
  reward: { face: amber[200], ledge: amber[400], text: amber[900] },
  wrong: { face: coral[400], ledge: coral[600], text: "#FFFFFF" },
} as const;

export type Tone = keyof typeof tones | "neutral";

/** Neutral (white) pressables take their colours from the theme. */
export function neutralTone(colors: { surface: string; border: string; textHeading: string }) {
  return { face: colors.surface, ledge: colors.border, text: colors.textHeading };
}

export const heroText = {
  muted: "rgba(255,255,255,0.88)",
  chip: "rgba(255,255,255,0.2)",
  difficultyBg: amber[100],
  difficultyText: amber[800],
  speakerLedge: blue[200],
  speakerIcon: blue[600],
} as const;

/** The six text styles. Weights map to Nunito files through the Text component. */
export const type = {
  headword: { fontSize: 44, lineHeight: 50, fontWeight: "900", letterSpacing: -0.6 },
  screenTitle: { fontSize: 28, lineHeight: 34, fontWeight: "900", letterSpacing: -0.3 },
  cardTitle: { fontSize: 20, lineHeight: 26, fontWeight: "800" },
  definition: { fontSize: 17, lineHeight: 24, fontWeight: "700" },
  body: { fontSize: 15, lineHeight: 21, fontWeight: "400" },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "800", letterSpacing: 1 },
} as const satisfies Record<string, TextStyle>;

/** Headword size stepped down by length so long words stay on one line. */
export function headwordSize(word: string) {
  const n = word.length;
  const fontSize = n <= 10 ? 44 : n <= 12 ? 38 : n <= 14 ? 32 : n <= 17 ? 27 : 23;
  return { fontSize, lineHeight: Math.round(fontSize * 1.15) };
}
