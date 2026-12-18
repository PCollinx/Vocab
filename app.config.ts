/**
 * Expo app config (replaces app.json): typed, with comments.
 *
 * There is one app ID per platform for every build: com.wordwise.app on
 * Android and com.collinspaul.wordwise on iOS (Apple had com.wordwise.app
 * taken by another developer). Google and Apple sign-in are registered to
 * these IDs, so a separate dev app ID would need its own Firebase/Google
 * setup first.
 *
 * Over-the-air updates (EAS Update): each build listens on the channel set in
 * eas.json and only accepts updates with the same runtime version. The
 * fingerprint policy changes the runtime version whenever native code or
 * native config changes, so a JS update can never reach a build it would
 * crash.
 *
 * `eas update` evaluates this file on the publishing machine, so nothing here
 * may depend on build-time env vars: code that needs to know which build it
 * runs in reads Updates.channel instead.
 */
import type { ExpoConfig } from "expo/config";

const EAS_PROJECT_ID = "d7e58008-8518-475b-8c3e-e674eb1d6563";

const config: ExpoConfig = {
  name: "WordWise",
  slug: "vocab",
  scheme: "wordwise",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
    // Launch straight away from what's on the phone; a new update downloads
    // in the background and is used from the next launch.
    fallbackToCacheTimeout: 0,
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.collinspaul.wordwise",
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      EXDevMenuIsOnboardingFinished: true,
      EXDevMenuShowsAtLaunch: false,
    },
    usesAppleSignIn: true,
  },
  android: {
    package: "com.wordwise.app",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#378ADD",
    },
    predictiveBackGestureEnabled: false,
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
    permissions: ["android.permission.CAMERA"],
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    [
      "@react-native-google-signin/google-signin",
      {
        iosUrlScheme: "com.googleusercontent.apps.549372255118-io53ijmjimaon0d5831nbf5fe7loh6ss",
      },
    ],
    "./plugins/withGoogleServices",
    "./plugins/withGoogleModularHeaders",
    [
      "@sentry/react-native/expo",
      {
        organization: "collins-sb",
        project: "wordwise",
      },
    ],
    "expo-font",
    "expo-asset",
    "expo-apple-authentication",
    [
      "expo-image-picker",
      {
        photosPermission: "WordWise uses your photo library so you can choose a profile picture.",
        cameraPermission: "WordWise uses the camera so you can take a profile picture.",
        microphonePermission: false,
      },
    ],
    "expo-web-browser",
    "expo-background-task",
    [
      // Short sound effects only: no recording, no background playback.
      "expo-audio",
      {
        microphonePermission: false,
        recordAudioAndroid: false,
        enableBackgroundPlayback: false,
      },
    ],
  ],
  extra: {
    privacyPolicyUrl: "https://pcollinx.github.io/wordwise-privacy/",
    router: {},
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
};

export default config;
