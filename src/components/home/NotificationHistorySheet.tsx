import { FlatList, Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { RoundButton } from "../Ledge";
import { Text } from "../Text";
import { radius, type } from "../../constants/design";
import { useTheme } from "../../context/ThemeContext";
import { useAppStore } from "../../store/appStore";

/** Bottom sheet listing the word reminders received; tapping one opens the word. */
export function NotificationHistorySheet({
  visible,
  onClose,
  onOpenWord,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenWord: (word: string) => void;
}) {
  const { colors } = useTheme();
  const notificationHistory = useAppStore((s) => s.notificationHistory);
  return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={onClose}
      >
        <Pressable style={styles.modalOverlay} onPress={onClose}>
          <Pressable style={[styles.modalContent, { backgroundColor: colors.background }]} onPress={() => {}}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <View style={styles.modalHeader}>
              <Text variant="plain" style={[type.cardTitle, { color: colors.textHeading }]}>
                Notification history
              </Text>
              <RoundButton icon="close" label="Close" onPress={onClose} />
            </View>

            {notificationHistory.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="notifications-off-outline" size={44} color={colors.textMuted} />
                <Text variant="plain" style={[type.definition, { color: colors.textHeading }]}>
                  No notifications yet
                </Text>
                <Text variant="plain" style={[type.body, styles.centerText, { color: colors.textBody }]}>
                  Word reminders will appear here once received
                </Text>
              </View>
            ) : (
              <FlatList
                data={notificationHistory}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.historyList}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => {
                      onClose();
                      onOpenWord(item.word);
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.historyItem,
                      { backgroundColor: colors.surface },
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.historyIcon, { backgroundColor: colors.primaryLight }]}>
                      <Ionicons name="book-outline" size={18} color={colors.primary} />
                    </View>
                    <View style={styles.flex}>
                      <Text variant="plain" style={[styles.historyWord, { color: colors.textHeading }]}>
                        {item.word}
                      </Text>
                      {item.definition ? (
                        <Text variant="plain" style={[type.body, { color: colors.textBody }]} numberOfLines={2}>
                          {item.definition}
                        </Text>
                      ) : null}
                      <Text variant="plain" style={[styles.historyTime, { color: colors.textBody }]}>
                        {new Date(item.receivedAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>
                  </Pressable>
                )}
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  centerText: { textAlign: "center" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    maxHeight: "75%",
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  historyList: { gap: 8, paddingBottom: 16 },
  historyItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, borderRadius: radius.card, padding: 16 },
  historyIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
  historyWord: { fontSize: 17, fontWeight: "800" },
  historyTime: { fontSize: 12, marginTop: 4 },
});
