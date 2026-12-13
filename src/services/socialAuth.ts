/**
 * Apple and Google sign-in, shared by the auth screen and onboarding's
 * "Save your progress" step. Each returns true when the person is signed in,
 * false when they cancelled or it failed (the error is in `error`).
 */
import { useEffect, useState } from "react";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential, updateProfile } from "firebase/auth";
import { auth } from "./firebase";
import { getAppleCredential, isAppleCancel, isAppleSignInAvailable } from "./appleAuth";
import { useAppStore } from "../store/appStore";

const IOS_CLIENT_ID = "549372255118-0dh043d953silcnikfn2lddcmlabp2fa.apps.googleusercontent.com";
const WEB_CLIENT_ID = "549372255118-d1um0k07t0gn4442n4iakg6afe7vs02e.apps.googleusercontent.com";

GoogleSignin.configure({
  webClientId: WEB_CLIENT_ID,
  iosClientId: IOS_CLIENT_ID,
  offlineAccess: false,
});

export function useSocialSignIn() {
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const signInWithApple = async (): Promise<boolean> => {
    if (appleLoading) return false;
    setAppleLoading(true);
    setError("");
    try {
      const { credential, fullName } = await getAppleCredential();
      const result = await signInWithCredential(auth, credential);
      if (fullName && !result.user.displayName) {
        await updateProfile(result.user, { displayName: fullName });
      }
      const name = result.user.displayName ?? fullName;
      useAppStore.setState({
        isLoggedIn: true,
        isGuest: false,
        userEmail: result.user.email ?? null,
        ...(name && { userName: name }),
      });
      return true;
    } catch (err: any) {
      if (isAppleCancel(err)) return false;
      if (__DEV__) console.error("Apple sign-in error:", err?.code, err?.message, err);
      setError("Apple sign-in failed. Please try again.");
      return false;
    } finally {
      setAppleLoading(false);
    }
  };

  const signInWithGoogle = async (): Promise<boolean> => {
    if (googleLoading) return false;
    setGoogleLoading(true);
    setError("");
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signIn();
      const { idToken } = await GoogleSignin.getTokens();
      if (!idToken) throw new Error("No ID token");
      const result = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      useAppStore.setState({
        isLoggedIn: true,
        isGuest: false,
        userEmail: result.user.email ?? null,
        ...(result.user.displayName && { userName: result.user.displayName }),
      });
      return true;
    } catch (err: any) {
      if (__DEV__) console.error("Google sign-in error:", err?.code, err?.message, err);
      setError("Google sign-in failed. Please try again.");
      return false;
    } finally {
      setGoogleLoading(false);
    }
  };

  return { appleAvailable, appleLoading, googleLoading, error, setError, signInWithApple, signInWithGoogle };
}
