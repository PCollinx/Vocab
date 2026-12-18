import type { StoreSlice, AccountActions, AppState } from "../types";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as firebaseUpdateProfile,
  reauthenticateWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  updatePassword,
  deleteUser,
  revokeAccessToken,
} from "firebase/auth";
import { GOOGLE_UNAVAILABLE, GoogleSignin } from "../../services/googleSignin";
import * as FileSystem from "expo-file-system/legacy";
import { auth } from "../../services/firebase";
import { getAppleCredential } from "../../services/appleAuth";
import { cancelAllNotifications } from "../../services/notificationService";
import { initialState, USER_DATA_RESET } from "../initialState";

// userSync imports this store, so load it lazily to avoid a require cycle.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const userSync = () => require('../../services/userSync') as typeof import('../../services/userSync');

export function firebaseAuthError(code: string): string {
  switch (code) {
    case 'auth/email-already-in-use': return 'An account with this email already exists.';
    case 'auth/invalid-email': return 'Please enter a valid email address.';
    case 'auth/weak-password': return 'Password must be at least 6 characters.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential': return 'Invalid email or password.';
    case 'auth/too-many-requests': return 'Too many attempts. Please try again later.';
    case 'auth/requires-recent-login': return 'Please log out and log back in to make this change.';
    case 'auth/account-exists-with-different-credential': return 'An account already exists with this email. Try a different sign-in method.';
    default: return 'Something went wrong. Please try again.';
  }
}

/** Guest mode, sign-up, log-in, profile edits, log-out and account deletion. */
export const createAccountSlice: StoreSlice<AccountActions> = (set, get) => ({
    continueAsGuest: () => {
      set({ isGuest: true });
    },

    signup: async (name, email, password) => {
      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await firebaseUpdateProfile(credential.user, { displayName: name });
        set({ userName: name, userEmail: email, isLoggedIn: true, isGuest: false });
        return { success: true };
      } catch (error: any) {
        return { success: false, error: firebaseAuthError(error.code) };
      }
    },

    login: async (email, password) => {
      try {
        await signInWithEmailAndPassword(auth, email, password);
        set({ isLoggedIn: true, userEmail: email });
        return { success: true };
      } catch (error: any) {
        return { success: false, error: firebaseAuthError(error.code) };
      }
    },

    logout: async () => {
      const sync = userSync();
      await sync.flushSync();
      sync.stopSync();
      await signOut(auth).catch(() => {});
      await cancelAllNotifications();
      const { userAvatar } = get();
      if (userAvatar) {
        FileSystem.deleteAsync(userAvatar, { idempotent: true }).catch(() => {});
      }
      set({ ...USER_DATA_RESET, isLoggedIn: false, isGuest: false });
    },

    updateProfile: async ({ name, bio, age, newPassword, currentPassword }) => {
      const user = auth.currentUser;
      if (!user) return { success: false, error: 'Not logged in.' };
      try {
        // Only a password change needs a fresh sign-in; name/bio/age don't.
        if (newPassword) {
          if (!user.email || !currentPassword) return { success: false, error: 'Enter your current password to change it.' };
          const credential = EmailAuthProvider.credential(user.email, currentPassword);
          await reauthenticateWithCredential(user, credential);
        }
        if (name !== undefined) {
          await firebaseUpdateProfile(user, { displayName: name });
        }
        if (newPassword) await updatePassword(user, newPassword);
        const updates: Partial<AppState> = {};
        if (name !== undefined) updates.userName = name;
        if (bio !== undefined) updates.userBio = bio;
        if (age !== undefined) updates.userAge = age;
        set(updates);
        return { success: true };
      } catch (error: any) {
        return { success: false, error: firebaseAuthError(error.code) };
      }
    },

    deleteAccount: async (password?: string) => {
      const user = auth.currentUser;
      if (!user) return { success: false, error: 'Not logged in.' };
      try {
        const provider = user.providerData[0]?.providerId;
        if (provider === 'apple.com') {
          const { credential, authorizationCode } = await getAppleCredential();
          await reauthenticateWithCredential(user, credential);
          if (authorizationCode) await revokeAccessToken(auth, authorizationCode);
        } else if (provider === 'google.com') {
          if (!GoogleSignin) throw new Error(GOOGLE_UNAVAILABLE);
          await GoogleSignin.hasPlayServices();
          await GoogleSignin.signIn();
          const { idToken } = await GoogleSignin.getTokens();
          if (!idToken) throw new Error('No ID token');
          const credential = GoogleAuthProvider.credential(idToken);
          await reauthenticateWithCredential(user, credential);
        } else {
          if (!user.email || !password) return { success: false, error: 'Password is required.' };
          const credential = EmailAuthProvider.credential(user.email, password);
          await reauthenticateWithCredential(user, credential);
        }
        await userSync().deleteRemoteUserData(user.uid);
        await deleteUser(user);
        await cancelAllNotifications();
        const { userAvatar } = get();
        if (userAvatar) {
          FileSystem.deleteAsync(userAvatar, { idempotent: true }).catch(() => {});
        }
        set({ ...initialState, isLoading: false, hasCompletedOnboarding: true });
        return { success: true };
      } catch (error: any) {
        return { success: false, error: firebaseAuthError(error.code) };
      }
    },
});
