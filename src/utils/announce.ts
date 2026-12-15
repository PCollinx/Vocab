import { AccessibilityInfo, Platform } from "react-native";

/**
 * Speak a message to VoiceOver. Android's TalkBack hears the same changes
 * through accessibilityLiveRegion, so announcing there too would repeat it.
 * `always`: also announce on Android, for changes no live region covers.
 */
export function announce(message: string, always = false) {
  if (Platform.OS === "ios" || always) AccessibilityInfo.announceForAccessibility(message);
}
