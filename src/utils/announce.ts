import { AccessibilityInfo } from "react-native";

/** Speak a message to VoiceOver and TalkBack: for changes that happen away from the reader's focus. */
export function announce(message: string) {
  AccessibilityInfo.announceForAccessibility(message);
}
