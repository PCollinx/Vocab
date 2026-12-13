/**
 * Confirm deleting the account. Email accounts confirm with their password;
 * Apple and Google accounts are asked to sign in again by the store.
 */
import { useState } from "react";
import { FormSheet, GhostButton, Notice, PasswordField } from "../Field";
import { LedgeButton } from "../Ledge";
import { Text } from "../Text";
import { useTheme } from "../../context/ThemeContext";
import { useAppStore } from "../../store/appStore";
import { StyleSheet } from "react-native";

export function DeleteAccountSheet({
  visible, onClose, onDeleted, provider,
}: {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
  /** "password", "apple.com" or "google.com" */
  provider: string;
}) {
  const { colors } = useTheme();
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const usesPassword = provider === "password";

  const confirm = async () => {
    setError("");
    if (usesPassword && !password) return setError("Enter your password to confirm.");
    setDeleting(true);
    const result = await deleteAccount(usesPassword ? password : undefined);
    setDeleting(false);
    if (!result.success) return setError(result.error ?? "We couldn’t delete your account. Please try again.");
    onDeleted();
  };

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      onShow={() => { setPassword(""); setError(""); }}
      title="Delete your account?"
      sub="Your words, saved list, streak and quiz history are deleted for good. This can’t be undone."
    >
      {!!error && <Notice message={error} />}
      {usesPassword ? (
        <PasswordField placeholder="Your password" value={password} onChangeText={setPassword} textContentType="password" testID="delete-password" />
      ) : (
        <Text variant="plain" style={[styles.note, { color: colors.textBody }]}>
          To confirm it’s you, we’ll ask you to sign in with {provider === "apple.com" ? "Apple" : "Google"} once more.
        </Text>
      )}
      <LedgeButton title={deleting ? "Deleting…" : "Delete my account"} tone="wrong" onPress={confirm} disabled={deleting} testID="delete-confirm" />
      <GhostButton title="Keep my account" onPress={onClose} />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 15, lineHeight: 21, fontWeight: "700" },
});
