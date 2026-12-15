/**
 * Edit profile as a full page sheet: Cancel / Edit profile / Save across the
 * top, the photo, name and bio, and (for email accounts) a password change
 * tucked behind its own row so it isn't the first thing people see.
 */
import { useState } from "react";
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "../Text";
import { Field, Notice, PasswordField } from "../Field";
import { SectionLabel } from "../Ledge";
import { blue } from "../../constants";
import { radius } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { useAppStore } from "../../store/appStore";

const DEFAULT_BIO = "Vocabulary enthusiast"; // old store default, never shown

export function EditProfileSheet({
  visible, onClose, onChangePhoto, canChangePassword,
}: {
  visible: boolean;
  onClose: () => void;
  onChangePhoto: () => void;
  canChangePassword: boolean;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { userName, userBio, userAvatar, updateProfile } = useAppStore();

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName(userName ?? "");
    setBio(userBio && userBio !== DEFAULT_BIO ? userBio : "");
    setChangingPassword(false);
    setCurrentPassword("");
    setNewPassword("");
    setError("");
  };

  const save = async () => {
    setError("");
    if (!name.trim()) return setError("Your name can’t be empty.");
    if (changingPassword && newPassword) {
      if (newPassword.length < 6) return setError("Your new password needs at least 6 characters.");
      if (!currentPassword) return setError("Enter your current password to change it.");
    }
    setSaving(true);
    const result = await updateProfile({
      name: name.trim(),
      bio: bio.trim(),
      newPassword: (changingPassword && newPassword) || undefined,
      currentPassword: (changingPassword && currentPassword) || undefined,
    });
    setSaving(false);
    if (!result.success) return setError(result.error ?? "We couldn’t save that. Please try again.");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onShow={reset}>
      <KeyboardAvoidingView style={[styles.root, { backgroundColor: colors.background }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[styles.bar, { borderBottomColor: colors.border, paddingTop: Platform.OS === "android" ? insets.top + 8 : 14 }]}>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={8} style={styles.barSide}>
            <Text variant="plain" style={[styles.barAction, { color: colors.textBody }]}>Cancel</Text>
          </Pressable>
          <Text variant="plain" style={[styles.barTitle, { color: colors.textHeading }]} accessibilityRole="header">Edit profile</Text>
          <Pressable onPress={save} disabled={saving} accessibilityRole="button" hitSlop={8} style={[styles.barSide, styles.barRight]} testID="edit-profile-save">
            <Text variant="plain" style={[styles.barAction, styles.save, { color: saving ? colors.textMuted : colors.primaryLightText }]}>
              {saving ? "Saving…" : "Save"}
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <Pressable onPress={onChangePhoto} accessibilityRole="button" accessibilityLabel="Change your photo" style={styles.photo}>
            <View style={[styles.avatarLedge, { backgroundColor: blue[600] }]}>
              {userAvatar ? (
                <Image source={{ uri: userAvatar }} style={[styles.avatar, { borderColor: colors.surface }]} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: blue[500], borderColor: colors.surface }]}>
                  <Text variant="plain" style={styles.initial}>{(name || userName || "L").charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </View>
            <Text variant="plain" style={[styles.photoText, { color: colors.primaryLightText }]}>Change photo</Text>
          </Pressable>

          {!!error && <Notice message={error} />}

          <SectionLabel>About you</SectionLabel>
          <View style={styles.group}>
            <Field icon="person" placeholder="Full name" value={name} onChangeText={setName} autoCapitalize="words" textContentType="name" />
            <Field icon="pencil" placeholder="A short bio" value={bio} onChangeText={setBio} maxLength={60} />
            <Text variant="plain" style={[styles.hint, { color: colors.textMuted }]}>Shown under your name. {60 - bio.length} characters left.</Text>
          </View>

          {canChangePassword && (
            <>
              <SectionLabel>Password</SectionLabel>
              {changingPassword ? (
                <View style={styles.group}>
                  <PasswordField placeholder="Current password" showLabel="current password" value={currentPassword} onChangeText={setCurrentPassword} textContentType="password" />
                  <PasswordField placeholder="New password" showLabel="new password" value={newPassword} onChangeText={setNewPassword} textContentType="newPassword" />
                  <Text variant="plain" style={[styles.hint, { color: colors.textMuted }]}>At least 6 characters.</Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => setChangingPassword(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Change password"
                  testID="edit-change-password"
                  style={({ pressed }) => [styles.row, { backgroundColor: colors.surface }, pressed && styles.pressed]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name="key" size={18} color={colors.primaryLightText} />
                  </View>
                  <Text variant="plain" style={[styles.rowLabel, { color: colors.textHeading }]}>Change password</Text>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1.5 },
  barSide: { width: 84 },
  barRight: { alignItems: "flex-end" },
  barTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "900" },
  barAction: { fontSize: 17, fontWeight: "700" },
  save: { fontWeight: "900" },
  body: { padding: 16, gap: 14 },
  photo: { alignSelf: "center", alignItems: "center", gap: 8, marginVertical: 6 },
  avatarLedge: { width: 88, height: 93, borderRadius: 46, paddingBottom: 5 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  initial: { color: "#FFFFFF", fontSize: 36, fontWeight: "900" },
  photoText: { fontSize: 16, fontWeight: "800" },
  group: { gap: 10, marginTop: -4 },
  hint: { fontSize: 14, fontWeight: "700", marginLeft: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 14, borderRadius: radius.card, marginTop: -4 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel: { flex: 1, fontSize: 17, fontWeight: "800" },
  pressed: { opacity: 0.75 },
});
