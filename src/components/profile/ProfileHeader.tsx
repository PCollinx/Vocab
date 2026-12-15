import { Image, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useShallow } from "zustand/react/shallow";
import { HeroCard, LedgeButton } from "../Ledge";
import { Text } from "../Text";
import { amber, blue } from "../../constants";
import { heroText, type } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { auth } from "../../services/firebase";
import { useAppStore } from "../../store/appStore";
import { nextWordBadge } from "../../utils/badges";

const DEFAULT_BIO = "Vocabulary enthusiast"; // old store default, never shown

/** Avatar, name and one line about the account. Tapping the avatar changes it. */
export function ProfileIdentity({ onChangePhoto }: { onChangePhoto: () => void }) {
  const { colors } = useTheme();
  const { userName, userAvatar, userBio, isGuest } = useAppStore(
    useShallow((s) => ({ userName: s.userName, userAvatar: s.userAvatar, userBio: s.userBio, isGuest: s.isGuest })),
  );
  const email = auth.currentUser?.email;
  const bio = userBio && userBio !== DEFAULT_BIO ? userBio : undefined;
  const subtitle = isGuest ? "Guest · saved on this phone only" : bio ?? email ?? "Signed in";

  return (
    <View style={styles.identity}>
      <Pressable onPress={onChangePhoto} accessibilityRole="button" accessibilityLabel="Change your photo" hitSlop={4}>
        <View style={[styles.avatarLedge, { backgroundColor: blue[600] }]}>
          {userAvatar ? (
            <Image source={{ uri: userAvatar }} style={[styles.avatar, { borderColor: colors.surface }]} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: blue[500], borderColor: colors.surface }]}>
              <Text variant="plain" style={styles.avatarInitial}>
                {(userName || "L").charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>
        <View style={[styles.cameraBadge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="camera" size={13} color={blue[600]} />
        </View>
      </Pressable>
      <View style={styles.identityText}>
        <Text variant="plain" style={[type.screenTitle, { color: colors.textHeading }]} numberOfLines={1} accessibilityRole="header">
          {userName || "Learner"}
        </Text>
        <Text variant="plain" style={[styles.subtitle, { color: colors.textBody }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

/** The one hero: a sign-in pitch for guests, the next badge otherwise. */
export function ProfileHero() {
  const router = useRouter();
  const { isGuest, totalWordsLearned } = useAppStore(
    useShallow((s) => ({ isGuest: s.isGuest, totalWordsLearned: s.totalWordsLearned })),
  );
  const next = nextWordBadge(totalWordsLearned);

  if (isGuest) {
    return (
        <HeroCard style={styles.heroFace}>
          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Ionicons name="cloud-upload" size={22} color="#FFFFFF" />
            </View>
            <View style={styles.heroText}>
              <Text variant="plain" style={[type.cardTitle, styles.onHero]}>Back up your progress</Text>
              <Text variant="plain" style={styles.heroSub}>
                {totalWordsLearned > 0
                  ? `Sign in so your ${totalWordsLearned === 1 ? "word" : `${totalWordsLearned} words`} and streak follow you to a new phone.`
                  : "Sign in so your words and streak follow you to a new phone."}
              </Text>
            </View>
          </View>
          <LedgeButton
            title="Sign in or create account"
            tone="reward"
            height={52}
            onPress={() => router.push({ pathname: "/auth", params: { mode: "signup" } })}
            testID="profile-sign-in"
          />
        </HeroCard>
    );
  }
  return (
      <HeroCard style={[styles.heroFace, styles.heroRow]}>
        <View style={styles.nextBadge}>
          {next ? (
            <Text variant="plain" style={styles.nextBadgeMark}>{next.mark}</Text>
          ) : (
            <Ionicons name="trophy" size={24} color="#FFFFFF" />
          )}
        </View>
        <View style={styles.heroText}>
          <Text variant="plain" style={[type.label, { color: heroText.muted }]}>
            {next ? "NEXT BADGE" : "ALL BADGES EARNED"}
          </Text>
          <Text variant="plain" style={[type.cardTitle, styles.onHero]}>
            {next
              ? `${next.target - next.current} ${next.target - next.current === 1 ? "word" : "words"} to ${next.label.toLowerCase()}`
              : "You’ve earned every badge"}
          </Text>
          {next && (
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.round((next.current / next.target) * 100)}%` }]} />
            </View>
          )}
        </View>
      </HeroCard>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  identityText: { flex: 1 },
  subtitle: { fontSize: 14, fontWeight: "700" },
  avatarLedge: { width: 64, height: 68, borderRadius: 34, paddingBottom: 4 },
  avatar: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  avatarInitial: { color: "#FFFFFF", fontSize: 27, fontWeight: "900" },
  cameraBadge: {
    position: "absolute", right: -4, bottom: -2, width: 26, height: 26, borderRadius: 13,
    borderWidth: 1.5, alignItems: "center", justifyContent: "center",
  },

  heroFace: { padding: 18, gap: 14 },
  heroRow: { flexDirection: "row", alignItems: "center" },
  heroTop: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: heroText.chip, alignItems: "center", justifyContent: "center" },
  heroText: { flex: 1, gap: 4 },
  onHero: { color: "#FFFFFF" },
  heroSub: { color: heroText.muted, fontSize: 15, lineHeight: 21 },
  nextBadge: {
    width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.7)", backgroundColor: heroText.chip, alignItems: "center", justifyContent: "center",
  },
  nextBadgeMark: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  bar: { height: 12, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.22)", overflow: "hidden", marginTop: 4 },
  barFill: { height: "100%", borderRadius: 6, backgroundColor: amber[200] },
});
