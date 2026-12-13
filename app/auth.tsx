/**
 * Log in / create an account (design pass 2026-12-13). Reached from the
 * welcome screen ("I already have an account"), onboarding's "Save your
 * progress" step, and Profile. There is no login wall: this screen is
 * always optional, so it has a back button and no guest button.
 *
 * Params: mode = "login" | "signup"; from = "onboarding" when onboarding
 * sent the person here, so finishing goes straight to the tabs.
 */
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../src/services/firebase";
import { useSocialSignIn } from "../src/services/socialAuth";
import { Field, FormSheet, GhostButton, LedgeButton, Notice, PasswordField, RoundButton, Text } from "../src/components";
import { radius, type } from "../src/constants/design";
import { useTheme } from "../src/context/ThemeContext";
import { useAppStore } from "../src/store/appStore";

type Mode = "login" | "signup";
const EMAIL = /\S+@\S+\.\S+/;

export default function AuthScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; from?: string }>();
  const { colors, isDark } = useTheme();
  const { signup, login, completeOnboarding } = useAppStore();
  const social = useSocialSignIn();

  const [mode, setMode] = useState<Mode>(params.mode === "signup" ? "signup" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);

  const error = formError || social.error;
  const busy = loading || social.appleLoading || social.googleLoading;
  const isSignup = mode === "signup";

  const switchMode = () => {
    setMode(isSignup ? "login" : "signup");
    setFormError("");
    social.setError("");
  };

  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/welcome");
  };

  /**
   * Where to go once signed in. Logging in means you've used WordWise before,
   * so you skip onboarding; a new account made from the welcome screen still
   * gets the first word and the goal setup.
   */
  const done = async (isNewAccount: boolean) => {
    const { hasCompletedOnboarding } = useAppStore.getState();
    if (params.from === "onboarding" || !isNewAccount || hasCompletedOnboarding) {
      if (!hasCompletedOnboarding) await completeOnboarding();
      router.dismissAll();
      router.replace("/(tabs)");
    } else {
      router.replace("/onboarding");
    }
  };

  const viaSocial = async (signIn: () => Promise<boolean>) => {
    setFormError("");
    if (await signIn()) done(isSignup);
  };

  const submit = async () => {
    setFormError("");
    social.setError("");
    const cleanEmail = email.toLowerCase().trim();
    if (isSignup && !name.trim()) return setFormError("Please enter your name.");
    if (!EMAIL.test(cleanEmail)) return setFormError("Please enter a valid email.");
    if (isSignup && password.length < 6) return setFormError("Your password needs at least 6 characters.");
    if (!password) return setFormError("Please enter your password.");

    setLoading(true);
    const result = isSignup ? await signup(name.trim(), cleanEmail, password) : await login(cleanEmail, password);
    setLoading(false);
    if (!result.success) return setFormError(result.error ?? (isSignup ? "Sign up failed." : "Login failed."));
    done(isSignup);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <RoundButton icon="chevron-back" label="Back" onPress={back} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.title}>
          <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} accessibilityRole="header">
            {isSignup ? "Create your account" : "Welcome back"}
          </Text>
          <Text variant="plain" style={[styles.sub, { color: colors.textBody }]}>
            {isSignup ? "Back up your words and streak, and keep them on every device." : "Log in to pick up where you left off."}
          </Text>
        </View>

        {!!error && <Notice message={error} />}

        <View style={styles.socials}>
          {social.appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={radius.button}
              style={styles.apple}
              onPress={() => viaSocial(social.signInWithApple)}
            />
          )}
          <LedgeButton
            title={social.googleLoading ? "Connecting…" : "Continue with Google"}
            icon="logo-google"
            tone="neutral"
            onPress={() => viaSocial(social.signInWithGoogle)}
            disabled={busy}
          />
        </View>

        <View style={styles.dividerRow}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text variant="plain" style={[styles.dividerText, { color: colors.textMuted }]}>OR</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <View style={styles.fields}>
          {isSignup && (
            <Field
              icon="person"
              placeholder="Full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              testID="auth-name"
            />
          )}
          <Field
            icon="mail"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            testID="auth-email"
          />
          <PasswordField
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            autoComplete={isSignup ? "new-password" : "current-password"}
            textContentType={isSignup ? "newPassword" : "password"}
            returnKeyType="done"
            onSubmitEditing={submit}
            testID="auth-password"
          />
          {isSignup ? (
            <Text variant="plain" style={[styles.hint, { color: colors.textMuted }]}>At least 6 characters.</Text>
          ) : (
            <Pressable onPress={() => setShowReset(true)} accessibilityRole="button" style={styles.forgot} hitSlop={6}>
              <Text variant="plain" style={[styles.link, { color: colors.primaryLightText }]}>Forgot password?</Text>
            </Pressable>
          )}
        </View>

        <LedgeButton
          title={loading ? (isSignup ? "Creating account…" : "Logging in…") : isSignup ? "Create account" : "Log in"}
          onPress={submit}
          disabled={busy}
          testID="auth-submit"
        />

        <Pressable onPress={switchMode} accessibilityRole="button" style={styles.switch} testID="auth-switch">
          <Text variant="plain" style={[styles.switchText, { color: colors.textBody }]}>
            {isSignup ? "Already have an account? " : "New to WordWise? "}
            <Text variant="plain" style={[styles.link, { color: colors.primaryLightText }]}>
              {isSignup ? "Log in" : "Create an account"}
            </Text>
          </Text>
        </Pressable>
      </ScrollView>

      <ResetSheet visible={showReset} initialEmail={email} onClose={() => setShowReset(false)} />
    </KeyboardAvoidingView>
  );
}

function ResetSheet({ visible, initialEmail, onClose }: { visible: boolean; initialEmail: string; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    onClose();
    setSent(false);
    setError("");
  };

  const send = async () => {
    setError("");
    const clean = email.toLowerCase().trim();
    if (!EMAIL.test(clean)) return setError("Please enter a valid email.");
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, clean);
      setSent(true);
    } catch {
      setError("We couldn’t send that. Check the address and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormSheet
      visible={visible}
      onClose={close}
      onShow={() => setEmail(initialEmail)}
      title={sent ? "Check your email" : "Reset your password"}
      sub={sent ? `We sent a reset link to ${email.trim()}.` : "We’ll email you a link to choose a new one."}
    >
      {sent ? (
        <LedgeButton title="Done" onPress={close} />
      ) : (
        <>
          {!!error && <Notice message={error} />}
          <Field
            icon="mail"
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={send}
          />
          <LedgeButton title={loading ? "Sending…" : "Send reset link"} onPress={send} disabled={loading} />
          <GhostButton title="Cancel" onPress={close} />
        </>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 4 },
  scroll: { paddingHorizontal: 16, paddingTop: 8, gap: 16 },
  title: { gap: 6 },
  sub: { fontSize: 16, lineHeight: 22, fontWeight: "600" },

  socials: { gap: 12 },
  apple: { height: 56, width: "100%" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dividerLine: { flex: 1, height: 2, borderRadius: 1 },
  dividerText: { fontSize: 13, fontWeight: "900", letterSpacing: 1 },

  fields: { gap: 12 },
  hint: { fontSize: 14, fontWeight: "700", marginTop: -4, marginLeft: 4 },
  forgot: { alignSelf: "flex-end", paddingVertical: 2 },
  link: { fontSize: 16, fontWeight: "800" },
  switch: { alignItems: "center", paddingVertical: 8 },
  switchText: { fontSize: 16, fontWeight: "700" },
});
