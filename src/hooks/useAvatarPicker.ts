import { Alert } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useAppStore } from "../store/appStore";

/** Square-crops a photo from the camera or library and keeps a copy as the avatar. */
async function pickAvatar(useCamera: boolean): Promise<string | null> {
  if (useCamera) {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Camera permission is required");
      return null;
    }
  }
  const options = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.8 };
  const result = useCamera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  const pickedUri = !result.canceled ? result.assets?.[0]?.uri : undefined;
  if (!pickedUri) return null;
  // The picker's file is temporary: copy it somewhere that lasts.
  const ext = pickedUri.split(".").pop()?.split("?")[0] ?? "jpg";
  const destPath = `${FileSystem.documentDirectory}avatar_${Date.now()}.${ext}`;
  await FileSystem.copyAsync({ from: pickedUri, to: destPath });
  return destPath;
}

/** Returns a function that asks camera or library, then saves the new avatar. */
export function useAvatarPicker() {
  const setUserAvatar = useAppStore((s) => s.setUserAvatar);

  const pick = async (useCamera: boolean) => {
    try {
      const path = await pickAvatar(useCamera);
      if (path) setUserAvatar(path);
    } catch (error) {
      if (__DEV__) console.error("Error picking image:", error);
    }
  };

  return () =>
    Alert.alert(
      "Change your photo",
      "",
      [
        { text: "Camera", onPress: () => pick(true) },
        { text: "Photo Library", onPress: () => pick(false) },
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true },
    );
}
