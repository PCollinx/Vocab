/**
 * Form pieces in the WordWise design language: a 56 px text field, a notice
 * box for errors and confirmations, and a bottom sheet that holds a short form.
 */
import React, { ReactNode, useEffect, useState } from "react";
import {
  Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, TextInputProps, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { useTheme } from "../context/ThemeContext";
import { radius, type } from "../constants/design";
import { announce } from "../utils/announce";

type IconName = keyof typeof Ionicons.glyphMap;

/** A 56 px field: icon, input, optional trailing control. Blue border when focused. */
export function Field({
  icon, trailing, ...input
}: TextInputProps & { icon: IconName; trailing?: ReactNode }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, { backgroundColor: colors.surface, borderColor: focused ? colors.primary : colors.border }]}>
      <Ionicons name={icon} size={19} color={focused ? colors.primary : colors.textMuted} />
      <TextInput
        accessibilityLabel={input.placeholder}
        maxFontSizeMultiplier={1.35}
        {...input}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { color: colors.textHeading }, input.style]}
        onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
      />
      {trailing}
    </View>
  );
}

/** A password field with its own Show / Hide eye. */
export function PasswordField({ showLabel = "password", ...props }: TextInputProps & { showLabel?: string }) {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  return (
    <Field
      icon="lock-closed"
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!show}
      trailing={
        <Pressable
          onPress={() => setShow(!show)}
          accessibilityRole="button"
          accessibilityLabel={`${show ? "Hide" : "Show"} ${showLabel}`}
          hitSlop={8}
          style={styles.eye}
        >
          <Ionicons name={show ? "eye-off" : "eye"} size={20} color={colors.textMuted} />
        </Pressable>
      }
    />
  );
}

/** A tinted message box: errors, warnings and confirmations. */
export function Notice({ message, tone = "wrong" }: { message: string; tone?: "wrong" | "correct" | "warning" }) {
  const { colors } = useTheme();
  const look = {
    wrong: { bg: colors.wrongLight, fg: colors.wrongLightText, icon: "alert-circle" as const },
    warning: { bg: colors.wrongLight, fg: colors.wrongLightText, icon: "warning" as const },
    correct: { bg: colors.correctLight, fg: colors.correctLightText, icon: "checkmark-circle" as const },
  }[tone];
  useEffect(() => announce(message), [message]);
  return (
    <View style={[styles.notice, { backgroundColor: look.bg }]} accessibilityLiveRegion="polite">
      <Ionicons name={look.icon} size={18} color={look.fg} />
      <Text variant="plain" style={[styles.noticeText, { color: look.fg }]}>{message}</Text>
    </View>
  );
}

/** A bottom sheet with a handle, title and optional line under it. */
export function FormSheet({
  visible, title, sub, onClose, onShow, children,
}: {
  visible: boolean;
  title: string;
  sub?: string;
  onClose: () => void;
  onShow?: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const androidKeyboard = useAndroidKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={onShow}>
      {/* iOS: KeyboardAvoidingView lifts the sheet over the keyboard.
          Android: since Android 15's edge-to-edge, a Modal's window is no
          longer resized for the keyboard, so the sheet is padded by the
          keyboard's height instead (a KeyboardAvoidingView there re-measures
          on every keystroke and makes the sheet flicker). */}
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, androidKeyboard) + 20 },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.sheetBody}>
            <View style={styles.sheetTitle}>
              <Text variant="plain" style={[type.cardTitle, { color: colors.textHeading }]} accessibilityRole="header">{title}</Text>
              {!!sub && <Text variant="plain" style={[styles.sub, { color: colors.textBody }]}>{sub}</Text>}
            </View>
            {children}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Height of the on-screen keyboard on Android, 0 while it's hidden (and always 0 on iOS). */
function useAndroidKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/** The quiet text button under a sheet's main button. */
export function GhostButton({ title, onPress, testID }: { title: string; onPress: () => void; testID?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.ghost} testID={testID}>
      <Text variant="plain" style={[styles.ghostText, { color: colors.primaryLightText }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 56, flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: radius.tile, borderWidth: 2, paddingHorizontal: 14,
  },
  input: { flex: 1, height: "100%", fontSize: 17, fontFamily: "Nunito_700Bold" },
  eye: { padding: 4 },
  notice: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.tile },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: "700" },
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: { borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, paddingHorizontal: 20, paddingTop: 10, maxHeight: "92%" },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginBottom: 16 },
  sheetBody: { gap: 14 },
  sheetTitle: { gap: 4 },
  sub: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  ghost: { height: 48, alignItems: "center", justifyContent: "center" },
  ghostText: { fontSize: 16, fontWeight: "800" },
});
