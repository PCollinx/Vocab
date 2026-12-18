/**
 * Google Sign-In, loaded optionally. A build made before the native module was
 * added (or Expo Go) doesn't include it; importing it there would crash the
 * whole app at startup, so in that case `GoogleSignin` is null and the sign-in
 * buttons report that Google isn't available instead.
 */
import type * as GoogleSigninModule from "@react-native-google-signin/google-signin";

const IOS_CLIENT_ID = "549372255118-io53ijmjimaon0d5831nbf5fe7loh6ss.apps.googleusercontent.com";
const WEB_CLIENT_ID = "549372255118-d1um0k07t0gn4442n4iakg6afe7vs02e.apps.googleusercontent.com";

function load(): typeof GoogleSigninModule.GoogleSignin | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { GoogleSignin } = require("@react-native-google-signin/google-signin") as typeof GoogleSigninModule;
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID, offlineAccess: false });
    return GoogleSignin;
  } catch {
    if (__DEV__) console.warn("Google Sign-In isn't in this build; rebuild the app to use it.");
    return null;
  }
}

export const GoogleSignin = load();

export const GOOGLE_UNAVAILABLE = "Google sign-in isn't available in this version of the app.";
