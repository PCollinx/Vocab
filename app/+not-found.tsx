import { StyleSheet, View } from "react-native";
import type { ComponentProps } from "react";
import { Text as AppText, LedgeButton } from "../src/components";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/context/ThemeContext";

// Nunito via the shared Text; this screen sets every style itself.
const Text = (props: ComponentProps<typeof AppText>) => <AppText variant="plain" {...props} />;

export default function NotFoundScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Ionicons name="compass-outline" size={56} color={colors.primary} />
      <Text style={[styles.title, { color: colors.textHeading }]} accessibilityRole="header">This page wandered off</Text>
      <Text style={[styles.body, { color: colors.textBody }]}>
        The link you followed doesn’t lead anywhere in WordWise. Your words and progress are safe.
      </Text>
      <LedgeButton title="Back to today’s words" onPress={() => router.replace("/")} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 },
  title: { fontSize: 24, fontWeight: "800", textAlign: "center" },
  body: { fontSize: 16, lineHeight: 23, textAlign: "center", maxWidth: 320 },
  button: { marginTop: 12, alignSelf: "stretch" },
});
