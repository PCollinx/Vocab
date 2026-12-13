import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Image,
  Modal,
  Pressable,
  FlatList,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Linking,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { HeroCard, Ledge, LedgeButton, SectionLabel, Text } from "../../src/components";
import { amber, blue, spacing, borderRadius } from "../../src/constants";
import { heroText, radius, type } from "../../src/constants/design";
import { badges as badgeList, nextWordBadge, Badge } from "../../src/utils/badges";
import { useAppStore } from "../../src/store/appStore";
import { useTheme } from "../../src/context/ThemeContext";
import { useState, useEffect } from "react";
import { useRouter } from "expo-router";
import { auth } from "../../src/services/firebase";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  scheduleWordReminders,
  cancelAllNotifications,
  requestNotificationPermission,
} from "../../src/services/notificationService";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const DEFAULT_BIO = "Vocabulary enthusiast"; // old store default, never shown

/** A coloured icon tile, as used at the start of each settings row. */
function IconTile({ icon, bg, fg }: { icon: IconName; bg: string; fg: string }) {
  return (
    <View style={[styles.iconTile, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={19} color={fg} />
    </View>
  );
}

/** One row in a settings card. Pressable when given onPress. */
function SettingRow({
  icon, iconBg, iconFg, label, sub, right, onPress, first, danger, testID, accessibilityLabel,
}: {
  icon: IconName;
  iconBg: string;
  iconFg: string;
  label: string;
  sub?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  first?: boolean;
  danger?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <IconTile icon={icon} bg={iconBg} fg={iconFg} />
      <View style={styles.rowText}>
        <Text variant="plain" style={[styles.rowLabel, { color: danger ? colors.wrong : colors.textHeading }]}>{label}</Text>
        {!!sub && <Text variant="plain" style={[styles.rowSub, { color: colors.textBody }]}>{sub}</Text>}
      </View>
      {right}
      {onPress && <Ionicons name="chevron-forward" size={16} color={danger ? colors.wrong : colors.textMuted} />}
    </>
  );
  const rowStyle = [styles.row, !first && { borderTopWidth: 1.5, borderTopColor: colors.border }];
  if (!onPress) return <View style={rowStyle}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

/** Pick one of a few options; the chosen one sits raised on a white ledge. */
function Segmented<T extends string | number>({
  options, value, onChange, label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: colors.background }]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${label}: ${o.label}`}
            style={styles.segmentItem}
          >
            {active ? (
              <Ledge tone="neutral" depth={2} borderRadius={11} faceStyle={styles.segmentFace}>
                <Text variant="plain" style={[styles.segmentText, { color: colors.textHeading }]}>{o.label}</Text>
              </Ledge>
            ) : (
              <View style={styles.segmentFace}>
                <Text variant="plain" style={[styles.segmentText, { color: colors.textBody }]}>{o.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small raised square − / + button for the goal stepper. */
function StepButton({ icon, onPress, disabled, label }: { icon: IconName; onPress: () => void; disabled: boolean; label: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}>
      {({ pressed }) => (
        <Ledge tone="neutral" depth={3} borderRadius={11} pressed={pressed && !disabled} faceStyle={[styles.stepFace, { borderColor: colors.border }]} style={disabled && styles.disabled}>
          <Ionicons name={icon} size={18} color={blue[600]} />
        </Ledge>
      )}
    </Pressable>
  );
}

function BadgeTile({ badge }: { badge: Badge }) {
  const { colors, isDark } = useTheme();
  const meta = badge.state === "earned" ? "Earned" : badge.state === "locked" ? "Locked" : `${badge.current} / ${badge.target}`;
  let face;
  if (badge.state === "earned") {
    face = (
      <Ledge tone="reward" depth={4} borderRadius={27} faceStyle={styles.badgeFace}>
        <Text variant="plain" style={[styles.badgeMark, { color: amber[900] }]}>{badge.mark}</Text>
      </Ledge>
    );
  } else if (badge.state === "progress") {
    face = (
      <View style={[styles.badgeFace, styles.badgeDashed, { borderColor: isDark ? blue[400] : blue[200], backgroundColor: colors.surface }]}>
        <Text variant="plain" style={[styles.badgeMark, { color: colors.primaryLightText }]}>{badge.mark}</Text>
      </View>
    );
  } else {
    face = (
      <View style={[styles.badgeFace, { backgroundColor: colors.background }]}>
        <Ionicons name="lock-closed" size={18} color={colors.textMuted} />
      </View>
    );
  }
  return (
    <View style={styles.badge} accessible accessibilityLabel={`${badge.label}: ${meta}`}>
      <View style={styles.badgeSlot}>{face}</View>
      <Text variant="plain" style={[styles.badgeLabel, { color: colors.textHeading }]} numberOfLines={1}>{badge.label}</Text>
      <Text variant="plain" style={[styles.badgeMeta, { color: colors.textBody }]}>{meta}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    userName,
    userAge,
    totalWordsLearned,
    longestStreak,
    resetOnboarding,
    userAvatar,
    setUserAvatar,
    dailyGoal,
    setDailyGoal,
    reminderEnabled,
    setReminderEnabled,
    reminderTime,
    setReminderTime,
    notificationInterval,
    setNotificationInterval,
    updateProfile,
    deleteAccount,
    logout,
    isGuest,
    setDarkMode,
    isDarkMode,
    dailyWords,
    dailyWordsDate,
    userBio,
  } = useAppStore();

  const [showReminderTimeModal, setShowReminderTimeModal] = useState(false);
  const [selectedHour, setSelectedHour] = useState(
    parseInt(reminderTime.split(":")[0]),
  );
  const [selectedMinute, setSelectedMinute] = useState(
    parseInt(reminderTime.split(":")[1]),
  );
  const [isSchedulingNotifications, setIsSchedulingNotifications] =
    useState(false);

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editAge, setEditAge] = useState("");
  const [editCurrentPassword, setEditCurrentPassword] = useState("");
  const [editNewPassword, setEditNewPassword] = useState("");
  const [editConfirmPassword, setEditConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePw, setShowDeletePw] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const providerId = auth.currentUser?.providerData[0]?.providerId;
  const isGoogleUser = providerId === "google.com";
  const isAppleUser = providerId === "apple.com";
  const isPasswordUser = !isGoogleUser && !isAppleUser;


  const openEditProfile = () => {
    setEditName(userName ?? "");
    setEditBio(userBio ?? "");
    setEditAge(userAge != null ? String(userAge) : "");
    setEditCurrentPassword("");
    setEditNewPassword("");
    setEditConfirmPassword("");
    setEditError("");
    setEditSuccess(false);
    setShowEditProfile(true);
  };

  const handleSaveProfile = async () => {
    setEditError("");
    if (!editName.trim()) return setEditError("Name cannot be empty.");
    if (
      editAge &&
      (isNaN(Number(editAge)) || Number(editAge) < 1 || Number(editAge) > 120)
    ) {
      return setEditError("Enter a valid age.");
    }
    if (editNewPassword && editNewPassword.length < 6)
      return setEditError("New password must be at least 6 characters.");
    if (editNewPassword && editNewPassword !== editConfirmPassword)
      return setEditError("Passwords do not match.");
    if (editNewPassword && !editCurrentPassword)
      return setEditError("Enter your current password to change it.");

    const result = await updateProfile({
      name: editName.trim(),
      bio: editBio.trim() || undefined,
      age: editAge ? Number(editAge) : undefined,
      newPassword: editNewPassword || undefined,
      currentPassword: editCurrentPassword || undefined,
    });
    if (!result.success) return setEditError(result.error ?? "Update failed.");
    setEditSuccess(true);
    setTimeout(() => setShowEditProfile(false), 800);
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/auth");
        },
      },
    ]);
  };

  const openDeleteModal = () => {
    setDeletePassword("");
    setDeleteError("");
    setShowDeletePw(false);
    setShowDeleteModal(true);
  };

  const handleDeleteAccount = async () => {
    setDeleteError("");
    if (isPasswordUser && !deletePassword)
      return setDeleteError("Enter your password to confirm.");
    const result = await deleteAccount(
      isPasswordUser ? deletePassword : undefined,
    );
    if (!result.success)
      return setDeleteError(result.error ?? "Deletion failed.");
    setShowDeleteModal(false);
    router.replace("/auth");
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

  const scheduleNotifications = async () => {
    if (dailyWords.length === 0) return;
    try {
      setIsSchedulingNotifications(true);
      await scheduleWordReminders(
        dailyWords,
        reminderTime,
        notificationInterval,
      );
    } catch (error) {
      if (__DEV__) console.error("Error scheduling notifications:", error);
    } finally {
      setIsSchedulingNotifications(false);
    }
  };

  useEffect(() => {
    if (reminderEnabled) {
      scheduleNotifications();
    } else {
      cancelAllNotifications();
    }
  }, [
    dailyGoal,
    reminderTime,
    reminderEnabled,
    notificationInterval,
    // dailyWordsDate (not dailyWords.length) — the carousel usually stays the
    // same size day to day, so length never changes and this effect would
    // never reschedule with fresh content. The store also resyncs reminders
    // right after fetching, but this covers the case where the user changes
    // a reminder setting without dailyWords itself changing.
    dailyWordsDate,
  ]);

  const handlePickImage = async (useCamera: boolean) => {
    try {
      let result;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
          alert("Camera permission is required");
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
      }
      if (!result.canceled && result.assets && result.assets[0]) {
        const pickedUri = result.assets[0].uri;
        const ext = pickedUri.split(".").pop()?.split("?")[0] ?? "jpg";
        const destPath = `${FileSystem.documentDirectory}avatar_${Date.now()}.${ext}`;
        await FileSystem.copyAsync({ from: pickedUri, to: destPath });
        setUserAvatar(destPath);
      }
    } catch (error) {
      if (__DEV__) console.error("Error picking image:", error);
    }
  };

  const handleReminderTimeChange = () => {
    const hour = String(selectedHour).padStart(2, "0");
    const minute = String(selectedMinute).padStart(2, "0");
    setReminderTime(`${hour}:${minute}`);
    setShowReminderTimeModal(false);
  };

  const hourOptions = Array.from({ length: 24 }, (_, i) => i);
  const minuteOptions = [0, 15, 30, 45];

  const notificationPreview = Array.from(
    { length: Math.min(dailyWords.length || 5, 5) },
    (_, i) => {
      const [sh, sm] = reminderTime.split(":").map(Number);
      const total = sh * 60 + sm + i * notificationInterval * 60;
      const hh = Math.floor(total / 60) % 24;
      const mm = total % 60;
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    },
  ).join(", ");

  const chooseAvatar = () =>
    Alert.alert(
      "Change your photo",
      "",
      [
        { text: "Camera", onPress: () => handlePickImage(true) },
        { text: "Photo Library", onPress: () => handlePickImage(false) },
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true },
    );

  const email = auth.currentUser?.email;
  const bio = userBio && userBio !== DEFAULT_BIO ? userBio : undefined;
  const subtitle = isGuest ? "Guest · saved on this phone only" : bio ?? email ?? "Signed in";
  const badgeItems = badgeList(totalWordsLearned, longestStreak);
  const next = nextWordBadge(totalWordsLearned);
  const theme: "system" | "light" | "dark" = isDarkMode == null ? "system" : isDarkMode ? "dark" : "light";
  const wordsLine = `${totalWordsLearned} ${totalWordsLearned === 1 ? "word" : "words"} learned`;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
      >
        {/* Who you are */}
        <View style={styles.identity}>
          <Pressable onPress={chooseAvatar} accessibilityRole="button" accessibilityLabel="Change your photo" hitSlop={4}>
            <View style={[styles.avatarLedge, { backgroundColor: blue[600] }]}>
              {userAvatar ? (
                <Image source={{ uri: userAvatar }} style={[styles.avatar, { borderColor: colors.surface }]} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: blue[400], borderColor: colors.surface }]}>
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

        {/* The one hero: sign-in pitch for guests, the next badge otherwise */}
        {isGuest ? (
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
              onPress={() => router.push("/auth")}
              testID="profile-sign-in"
            />
          </HeroCard>
        ) : (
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
        )}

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
                <StepButton icon="remove" label="Fewer words a day" disabled={dailyGoal <= 1} onPress={() => setDailyGoal(dailyGoal - 1)} />
                <Text variant="plain" style={[styles.stepValue, { color: colors.textHeading }]} accessibilityLabel={`Daily goal ${dailyGoal} words`}>
                  {dailyGoal}
                </Text>
                <StepButton icon="add" label="More words a day" disabled={dailyGoal >= 10} onPress={() => setDailyGoal(dailyGoal + 1)} />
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
                trackColor={{ false: colors.border, true: blue[400] }}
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
                {notificationPreview.split(", ").join(" · ")}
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
        <SectionLabel>Appearance</SectionLabel>
        <View style={[styles.card, styles.appearance, { backgroundColor: colors.surface }]}>
          <Segmented
            label="Appearance"
            value={theme}
            onChange={(v) => setDarkMode(v === "system" ? null : v === "dark")}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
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
      </ScrollView>

      {/* ── EDIT PROFILE MODAL ── */}
      <Modal
        visible={showEditProfile}
        animationType="slide"
        transparent
        onRequestClose={() => setShowEditProfile(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={styles.modalHeader}>
              <Text variant="h4" color="heading">
                Edit Profile
              </Text>
              <Pressable onPress={() => setShowEditProfile(false)}>
                <Ionicons name="close" size={24} color={colors.textHeading} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {!!editError && (
                <View
                  style={[
                    styles.feedbackBox,
                    { backgroundColor: colors.wrongLight },
                  ]}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={15}
                    color={colors.wrong}
                  />
                  <Text
                    variant="bodySmall"
                    style={{ color: colors.wrong, flex: 1 }}
                  >
                    {editError}
                  </Text>
                </View>
              )}
              {editSuccess && (
                <View
                  style={[
                    styles.feedbackBox,
                    { backgroundColor: colors.correctLight },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={15}
                    color={colors.correct}
                  />
                  <Text
                    variant="bodySmall"
                    style={{ color: colors.correct, flex: 1 }}
                  >
                    Profile updated!
                  </Text>
                </View>
              )}

              <Text variant="label" color="muted" style={styles.editLabel}>
                Full Name
              </Text>
              <View
                style={[
                  styles.editInputRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={17}
                  color={colors.textMuted}
                  style={styles.editInputIcon}
                />
                <TextInput
                  style={[styles.editInput, { color: colors.textHeading }]}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Full name"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                />
              </View>

              <Text variant="label" color="muted" style={styles.editLabel}>
                Bio
              </Text>
              <View
                style={[
                  styles.editInputRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="pencil-outline"
                  size={17}
                  color={colors.textMuted}
                  style={styles.editInputIcon}
                />
                <TextInput
                  style={[styles.editInput, { color: colors.textHeading }]}
                  value={editBio}
                  onChangeText={setEditBio}
                  placeholder="A short bio"
                  placeholderTextColor={colors.textMuted}
                  maxLength={60}
                />
              </View>

              <Text variant="label" color="muted" style={styles.editLabel}>
                Age
              </Text>
              <View
                style={[
                  styles.editInputRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={17}
                  color={colors.textMuted}
                  style={styles.editInputIcon}
                />
                <TextInput
                  style={[styles.editInput, { color: colors.textHeading }]}
                  value={editAge}
                  onChangeText={setEditAge}
                  placeholder="Age"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                />
              </View>

              {isPasswordUser && (
              <>
              <Text variant="label" color="muted" style={styles.editLabel}>
                New Password (optional)
              </Text>
              <View
                style={[
                  styles.editInputRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={17}
                  color={colors.textMuted}
                  style={styles.editInputIcon}
                />
                <TextInput
                  style={[
                    styles.editInput,
                    styles.editInputFlex,
                    { color: colors.textHeading },
                  ]}
                  value={editNewPassword}
                  onChangeText={setEditNewPassword}
                  placeholder="Leave blank to keep current"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showNewPw}
                />
                <TouchableOpacity
                  onPress={() => setShowNewPw(!showNewPw)}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showNewPw ? "eye-off-outline" : "eye-outline"}
                    size={17}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {!!editNewPassword && (
                <>
                  <Text
                    variant="label"
                    color="muted"
                    style={styles.editLabel}
                  >
                    Confirm New Password
                  </Text>
                  <View
                    style={[
                      styles.editInputRow,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={17}
                      color={colors.textMuted}
                      style={styles.editInputIcon}
                    />
                    <TextInput
                      style={[
                        styles.editInput,
                        styles.editInputFlex,
                        { color: colors.textHeading },
                      ]}
                      value={editConfirmPassword}
                      onChangeText={setEditConfirmPassword}
                      placeholder="Confirm new password"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showNewPw}
                    />
                  </View>
                </>
              )}

              {!!editNewPassword && (
              <>
              <View
                style={[
                  styles.editDivider,
                  { backgroundColor: colors.border },
                ]}
              />

              <Text variant="label" color="muted" style={styles.editLabel}>
                Current Password (required to change password)
              </Text>
              <View
                style={[
                  styles.editInputRow,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="key-outline"
                  size={17}
                  color={colors.textMuted}
                  style={styles.editInputIcon}
                />
                <TextInput
                  style={[
                    styles.editInput,
                    styles.editInputFlex,
                    { color: colors.textHeading },
                  ]}
                  value={editCurrentPassword}
                  onChangeText={setEditCurrentPassword}
                  placeholder="Enter current password"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showCurrentPw}
                />
                <TouchableOpacity
                  onPress={() => setShowCurrentPw(!showCurrentPw)}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showCurrentPw ? "eye-off-outline" : "eye-outline"}
                    size={17}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
              </>
              )}
              </>
              )}

              <TouchableOpacity
                style={[
                  styles.actionButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={handleSaveProfile}
              >
                <Text variant="button" color="white">
                  Save Changes
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── DELETE ACCOUNT MODAL ── */}
      <Modal
        visible={showDeleteModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={styles.modalHeader}>
              <Text variant="h4" color="heading">
                Delete Account
              </Text>
              <Pressable onPress={() => setShowDeleteModal(false)}>
                <Ionicons name="close" size={24} color={colors.textHeading} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View
                style={[
                  styles.feedbackBox,
                  { backgroundColor: colors.wrongLight },
                ]}
              >
                <Ionicons
                  name="warning-outline"
                  size={15}
                  color={colors.wrong}
                />
                <Text
                  variant="bodySmall"
                  style={{ color: colors.wrong, flex: 1 }}
                >
                  This will permanently delete your account and all data
                  including bookmarks, progress, and quiz history. This cannot
                  be undone.
                </Text>
              </View>

              {!!deleteError && (
                <View
                  style={[
                    styles.feedbackBox,
                    {
                      backgroundColor: colors.wrongLight,
                      marginTop: spacing[2],
                    },
                  ]}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={15}
                    color={colors.wrong}
                  />
                  <Text
                    variant="bodySmall"
                    style={{ color: colors.wrong, flex: 1 }}
                  >
                    {deleteError}
                  </Text>
                </View>
              )}

              {!isPasswordUser ? (
                <Text
                  variant="bodySmall"
                  color="muted"
                  style={{ marginBottom: spacing[4] }}
                >
                  You’ll be asked to sign in with{" "}
                  {isAppleUser ? "Apple" : "Google"} to confirm your identity
                  before deletion.
                </Text>
              ) : (
                <>
                  <Text
                    variant="label"
                    color="muted"
                    style={styles.editLabel}
                  >
                    Enter your password to confirm
                  </Text>
                  <View
                    style={[
                      styles.editInputRow,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="key-outline"
                      size={17}
                      color={colors.textMuted}
                      style={styles.editInputIcon}
                    />
                    <TextInput
                      style={[
                        styles.editInput,
                        styles.editInputFlex,
                        { color: colors.textHeading },
                      ]}
                      value={deletePassword}
                      onChangeText={setDeletePassword}
                      placeholder="Current password"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry={!showDeletePw}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowDeletePw(!showDeletePw)}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={
                          showDeletePw ? "eye-off-outline" : "eye-outline"
                        }
                        size={17}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>
                </>
              )}

              <TouchableOpacity
                style={[
                  styles.actionButton,
                  { backgroundColor: colors.wrong },
                ]}
                onPress={handleDeleteAccount}
              >
                <Text variant="button" color="white">
                  Delete My Account
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── REMINDER TIME MODAL ── */}
      <Modal
        visible={showReminderTimeModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowReminderTimeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={styles.modalHeader}>
              <Text variant="h4" color="heading">
                Reminder Time
              </Text>
              <Pressable onPress={() => setShowReminderTimeModal(false)}>
                <Ionicons name="close" size={24} color={colors.textHeading} />
              </Pressable>
            </View>

            <Text variant="body" color="muted" style={styles.modalDescription}>
              Select the time to start receiving word reminders
            </Text>

            <View style={styles.timePickerContainer}>
              <View style={styles.pickerColumn}>
                <Text
                  variant="label"
                  color="heading"
                  style={styles.pickerLabel}
                >
                  Hour
                </Text>
                <FlatList
                  data={hourOptions}
                  keyExtractor={(item) => item.toString()}
                  scrollEnabled
                  renderItem={({ item }) => (
                    <Pressable
                      style={[
                        styles.timeOption,
                        {
                          backgroundColor:
                            selectedHour === item
                              ? colors.primary
                              : colors.background,
                        },
                      ]}
                      onPress={() => setSelectedHour(item)}
                    >
                      <Text
                        variant="h4"
                        color={selectedHour === item ? "white" : "heading"}
                      >
                        {String(item).padStart(2, "0")}
                      </Text>
                    </Pressable>
                  )}
                  scrollEventThrottle={16}
                  nestedScrollEnabled
                  style={styles.pickerList}
                />
              </View>

              <View style={styles.pickerColumn}>
                <Text
                  variant="label"
                  color="heading"
                  style={styles.pickerLabel}
                >
                  Minute
                </Text>
                <FlatList
                  data={minuteOptions}
                  keyExtractor={(item) => item.toString()}
                  scrollEnabled
                  renderItem={({ item }) => (
                    <Pressable
                      style={[
                        styles.timeOption,
                        {
                          backgroundColor:
                            selectedMinute === item
                              ? colors.primary
                              : colors.background,
                        },
                      ]}
                      onPress={() => setSelectedMinute(item)}
                    >
                      <Text
                        variant="h4"
                        color={selectedMinute === item ? "white" : "heading"}
                      >
                        {String(item).padStart(2, "0")}
                      </Text>
                    </Pressable>
                  )}
                  scrollEventThrottle={16}
                  nestedScrollEnabled
                  style={styles.pickerList}
                />
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.actionButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={handleReminderTimeChange}
            >
              <Text variant="button" color="white">
                Confirm
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 28, gap: 14 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },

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

  sectionHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: -6 },
  sectionMeta: { fontSize: 13, fontWeight: "700" },
  card: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 2, marginTop: -6 },
  badgeCard: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 8, paddingVertical: 16 },
  badge: { flex: 1, alignItems: "center", gap: 4 },
  badgeSlot: { height: 58, justifyContent: "flex-start" },
  badgeFace: { width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
  badgeDashed: { borderWidth: 2, borderStyle: "dashed" },
  badgeMark: { fontSize: 18, fontWeight: "900" },
  badgeLabel: { fontSize: 12, fontWeight: "800" },
  badgeMeta: { fontSize: 11, fontWeight: "700" },

  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, minHeight: 60 },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 17, fontWeight: "800" },
  rowSub: { fontSize: 13, fontWeight: "700" },
  iconTile: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },

  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepFace: { width: 34, height: 31, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderRadius: 11 },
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
  segment: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 14 },
  segmentItem: { flex: 1 },
  segmentFace: { height: 34, alignItems: "center", justifyContent: "center", borderRadius: 11 },
  segmentText: { fontSize: 15, fontWeight: "800" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    borderTopLeftRadius: borderRadius["3xl"],
    borderTopRightRadius: borderRadius["3xl"],
    paddingHorizontal: spacing[6],
    paddingTop: spacing[4],
    paddingBottom: spacing[6],
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing[4],
  },
  modalDescription: { marginBottom: spacing[6] },

  timePickerContainer: {
    flexDirection: "row",
    gap: spacing[4],
    marginBottom: spacing[6],
    height: 200,
  },
  pickerColumn: { flex: 1 },
  pickerLabel: { textAlign: "center", marginBottom: spacing[2] },
  pickerList: { flex: 1 },
  timeOption: {
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: borderRadius.md,
    marginVertical: spacing[1],
  },

  actionButton: {
    height: 48,
    borderRadius: borderRadius.full,
    justifyContent: "center",
    alignItems: "center",
    marginTop: spacing[5],
  },

  feedbackBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
    borderRadius: borderRadius.md,
    padding: spacing[3],
    marginBottom: spacing[3],
  },
  editLabel: { marginBottom: spacing[1], marginTop: spacing[3] },
  editInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: spacing[3],
    height: 48,
  },
  editInputIcon: { marginRight: spacing[2] },
  editInput: { flex: 1, height: "100%", fontSize: 15 },
  editInputFlex: { flex: 1 },
  eyeBtn: { padding: spacing[1] },
  editDivider: { height: 1, marginTop: spacing[5], marginBottom: spacing[1] },
});
