/**
 * Icons are drawn as font glyphs, so screen readers find each one as a
 * separate, unnamed text element. Every icon in the app is either decoration
 * or sits inside a control that carries its own label, so hide them all.
 * All @expo/vector-icons families share this one defaultProps object.
 */
import { Ionicons } from "@expo/vector-icons";

Object.assign(Ionicons.defaultProps ?? {}, {
  accessible: false,
  importantForAccessibility: "no",
  accessibilityElementsHidden: true,
});
