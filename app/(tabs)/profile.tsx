/**
 * Profile: who you are, badges, then settings cards (daily learning,
 * appearance, account, about). The pieces live in src/components/profile.
 */
import { View, StyleSheet, ScrollView, Switch, Pressable, ActivityIndicator, Alert, Linking } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Constants from "expo-constants";
import { useShallow } from "zustand/react/shallow";
import { SectionLabel, Text } from "../../src/components";
import { BadgeTile } from "../../src/components/profile/BadgeTile";
import { DeleteAccountSheet } from "../../src/components/profile/DeleteAccountSheet";
import { EditProfileSheet } from "../../src/components/profile/EditProfileSheet";
import { ProfileHero, ProfileIdentity } from "../../src/components/profile/ProfileHeader";
import { ReminderTimeSheet } from "../../src/components/profile/ReminderTimeSheet";
import { Segmented, SettingRow, StepButton } from "../../src/components/profile/SettingControls";
import { amber, blue } from "../../src/constants";
import { radius } from "../../src/constants/design";
import { useTheme } from "../../src/context/ThemeContext";
import { useAvatarPicker } from "../../src/hooks/useAvatarPicker";
import { useReminderSync } from "../../src/hooks/useReminderSync";
import { auth } from "../../src/services/firebase";
import { requestNotificationPermission } from "../../src/services/notificationService";
import { useAppStore } from "../../src/store/appStore";
import { badges as badgeList } from "../../src/utils/badges";
import { reminderTimes, REMINDERS_PER_DAY } from "../../src/utils/wordPlan";
import { feedback } from "../../src/utils/feedback";

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    totalWordsLearned,
    longestStreak,
    resetOnboarding,
    dailyGoal,
    setDailyGoal,
    reminderEnabled,
    soundEnabled,
    setSoundEnabled,
    setReminderEnabled,
    reminderTime,
    setReminderTime,
    notificationInterval,
    setNotificationInterval,
    logout,
    isGuest,
    setDarkMode,
    isDarkMode,
  } = useAppStore(
    useShallow((s) => ({
      totalWordsLearned: s.totalWordsLearned,
      longestStreak: s.longestStreak,
      resetOnboarding: s.resetOnboarding,
      dailyGoal: s.dailyGoal,
      setDailyGoal: s.setDailyGoal,
      reminderEnabled: s.reminderEnabled,
      soundEnabled: s.soundEnabled,
      setSoundEnabled: s.setSoundEnabled,
      setReminderEnabled: s.setReminderEnabled,
      reminderTime: s.reminderTime,
      setReminderTime: s.setReminderTime,
      notificationInterval: s.notificationInterval,
      setNotificationInterval: s.setNotificationInterval,
      logout: s.logout,
      isGuest: s.isGuest,
      setDarkMode: s.setDarkMode,
      isDarkMode: s.isDarkMode,
    })),
  );

  const isSchedulingNotifications = useReminderSync();
  const chooseAvatar = useAvatarPicker();

  const [showReminderTimeModal, setShowReminderTimeModal] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const providerId = auth.currentUser?.providerData[0]?.providerId;
  const isPasswordUser = providerId !== "google.com" && providerId !== "apple.com";

  const openEditProfile = () => setShowEditProfile(true);
  const openDeleteModal = () => setShowDeleteModal(true);

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/welcome");
        },
      },
    ]);
  };

  const toggleReminders = async (on: boolean) => {
    if (!on) return setReminderEnabled(false);
    if (await requestNotificationPermission()) return setReminderEnabled(true);
    Alert.alert(
      "Notifications are off",
      "Allow notifications for WordWise in Settings to get your daily word reminders.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ],
    );
  };

  const notificationPreview = reminderTimes(reminderTime, notificationInterval, Math.min(dailyGoal, REMINDERS_PER_DAY));
  const badgeItems = badgeList(totalWordsLearned, longestStreak);
  const theme: "system" | "light" | "dark" = isDarkMode == null ? "system" : isDarkMode ? "dark" : "light";
  const wordsLine = `${totalWordsLearned} ${totalWordsLearned === 1 ? "word" : "words"} learned`;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 8)}
        scrollEventThrottle={32}
      >
        <ProfileIdentity onChangePhoto={chooseAvatar} />
        <ProfileHero />

        {/* Badges */}
        <View style={styles.sectionHead}>
          <SectionLabel>Badges</SectionLabel>
          <Text variant="plain" style={[styles.sectionMeta, { color: colors.textBody }]} testID="stat-words">
            {wordsLine}
          </Text>
        </View>
        <View style={[styles.card, styles.badgeCard, { backgroundColor: colors.surface }]}>
          {badgeItems.map((b) => (
            <BadgeTile key={b.id} badge={b} />
          ))}
        </View>

        {/* Daily learning: goal and reminders together */}
        <SectionLabel>Daily learning</SectionLabel>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <SettingRow
            first
            icon="flag"
            iconBg={colors.correctLight}
            iconFg={colors.correctLightText}
            label="Daily goal"
            sub={`${dailyGoal} ${dailyGoal === 1 ? "word" : "words"} a day`}
            right={
              <View style={styles.stepper}>
                <StepButton icon="remove" label="Fewer words a day" disabled={dailyGoal <= 1} onPress={() => { feedback.select(); setDailyGoal(dailyGoal - 1); }} />
                <Text variant="plain" style={[styles.stepValue, { color: colors.textHeading }]} accessibilityLabel={`Daily goal ${dailyGoal} words`}>
                  {dailyGoal}
                </Text>
                <StepButton icon="add" label="More words a day" disabled={dailyGoal >= 10} onPress={() => { feedback.select(); setDailyGoal(dailyGoal + 1); }} />
              </View>
            }
          />
          <SettingRow
            icon="notifications"
            iconBg={colors.streakLight}
            iconFg={amber[400]}
            label="Reminders"
            sub={reminderEnabled ? "Nudges to learn through the day" : "Off"}
            right={
              <Switch
                value={reminderEnabled}
                onValueChange={toggleReminders}
                trackColor={{ false: colors.border, true: blue[500] }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={colors.border}
                accessibilityLabel="Daily reminders"
              />
            }
          />
          {reminderEnabled && (
            <View style={[styles.reminderBox, { borderTopColor: colors.border }]}>
              <View style={styles.reminderLine}>
                <Text variant="plain" style={[styles.reminderLabel, { color: colors.textBody }]}>First at</Text>
                <Pressable
                  onPress={() => setShowReminderTimeModal(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`First reminder at ${reminderTime}. Change`}
                  style={({ pressed }) => [styles.timeChip, { backgroundColor: colors.primaryLight }, pressed && styles.pressed]}
                >
                  <Text variant="plain" style={[styles.timeText, { color: colors.primaryLightText }]}>{reminderTime}</Text>
                </Pressable>
              </View>
              <View style={styles.reminderLine}>
                <Text variant="plain" style={[styles.reminderLabel, { color: colors.textBody }]}>Then every</Text>
                <View style={styles.intervalPicker}>
                  <Segmented
                    label="Remind every"
                    value={notificationInterval}
                    onChange={setNotificationInterval}
                    options={[1, 2, 3, 4].map((h) => ({ value: h, label: `${h}h` }))}
                  />
                </View>
              </View>
              <Text variant="plain" style={[styles.schedule, { color: colors.textBody }]}>
                {notificationPreview.join(" · ")}
              </Text>
              {isSchedulingNotifications && (
                <View style={styles.schedulingRow}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text variant="plain" style={[styles.schedule, { color: colors.textBody }]}>Scheduling…</Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Appearance */}
        <SectionLabel>Look and sound</SectionLabel>
        <View style={[styles.card, styles.appearance, { backgroundColor: colors.surface }]}>
          <Segmented
            label="Appearance"
            value={theme}
            onChange={(v) => {
              feedback.select();
              setDarkMode(v === "system" ? null : v === "dark");
            }}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
          <SettingRow
            icon="volume-high"
            iconBg={colors.primaryLight}
            iconFg={blue[600]}
            label="Sound effects"
            sub={soundEnabled ? "Quiet when your phone is on silent" : "Off"}
            right={
              <Switch
                value={soundEnabled}
                onValueChange={(on) => {
                  setSoundEnabled(on);
                  if (on) feedback.select();
                }}
                trackColor={{ false: colors.border, true: blue[500] }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={colors.border}
                accessibilityLabel="Sound effects"
                testID="sound-switch"
              />
            }
          />
        </View>

        {/* Account (signed in) and the dev-only reset */}
        {(!isGuest || __DEV__) && (
          <>
            <SectionLabel>{isGuest ? "Developer" : "Account"}</SectionLabel>
            <View style={[styles.card, { backgroundColor: colors.surface }]}>
              {!isGuest && (
                <>
                  <SettingRow
                    first
                    icon="person"
                    iconBg={colors.primaryLight}
                    iconFg={colors.primaryLightText}
                    label="Edit profile"
                    sub="Name, bio, password"
                    onPress={openEditProfile}
                  />
                  <SettingRow
                    icon="log-out"
                    iconBg={colors.background}
                    iconFg={colors.textBody}
                    label="Log out"
                    onPress={handleLogout}
                    testID="logout-button"
                    accessibilityLabel="Log out of your account"
                  />
                  <SettingRow
                    icon="trash"
                    iconBg={colors.wrongLight}
                    iconFg={colors.wrong}
                    label="Delete account"
                    onPress={openDeleteModal}
                    testID="delete-account-button"
                    danger
                  />
                </>
              )}
              {/* Testing aid only: never shown in store builds */}
              {__DEV__ && (
                <SettingRow
                  first={isGuest}
                  icon="refresh"
                  iconBg={colors.background}
                  iconFg={colors.textBody}
                  label="Reset onboarding"
                  onPress={resetOnboarding}
                />
              )}
            </View>
          </>
        )}

        {/* About: credits the licence of the bundled definitions requires */}
        <SectionLabel>About</SectionLabel>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <SettingRow
            first
            icon="book"
            iconBg={colors.background}
            iconFg={colors.textBody}
            label="Definitions from Wiktionary"
            sub="Adapted under CC BY-SA 3.0"
          />
          <SettingRow
            icon="information-circle"
            iconBg={colors.background}
            iconFg={colors.textBody}
            label="Version"
            right={<Text variant="plain" style={{ color: colors.textBody }}>{Constants.expoConfig?.version ?? "–"}</Text>}
          />
        </View>
      </ScrollView>
      {/* Content scrolls under a strip in the page colour, so it never runs
          into the clock; a hairline shows once something is underneath. */}
      <View
        pointerEvents="none"
        style={[
          styles.statusStrip,
          { height: insets.top, backgroundColor: colors.background, borderBottomColor: scrolled ? colors.border : "transparent" },
        ]}
      />

      <EditProfileSheet
        visible={showEditProfile}
        onClose={() => setShowEditProfile(false)}
        onChangePhoto={chooseAvatar}
        canChangePassword={isPasswordUser}
      />
      <DeleteAccountSheet
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onDeleted={() => {
          setShowDeleteModal(false);
          router.replace("/welcome");
        }}
        provider={providerId ?? "password"}
      />
      <ReminderTimeSheet
        visible={showReminderTimeModal}
        value={reminderTime}
        onClose={() => setShowReminderTimeModal(false)}
        onSave={setReminderTime}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  statusStrip: { position: "absolute", top: 0, left: 0, right: 0, borderBottomWidth: StyleSheet.hairlineWidth },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  pressed: { opacity: 0.75 },

  sectionHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: -6 },
  sectionMeta: { fontSize: 13, fontWeight: "700" },
  card: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 2, marginTop: -6 },
  badgeCard: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 16 },

  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepValue: { fontSize: 17, fontWeight: "900", minWidth: 22, textAlign: "center" },

  reminderBox: { borderTopWidth: 1.5, paddingVertical: 12, gap: 10 },
  reminderLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  reminderLabel: { fontSize: 15, fontWeight: "800" },
  timeChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  timeText: { fontSize: 15, fontWeight: "900" },
  intervalPicker: { width: 200 },
  schedule: { fontSize: 13, fontWeight: "700" },
  schedulingRow: { flexDirection: "row", alignItems: "center", gap: 8 },

  appearance: { paddingVertical: 12 },
});
