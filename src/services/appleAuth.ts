import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { OAuthProvider, type OAuthCredential } from 'firebase/auth';

export async function isAppleSignInAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export function isAppleCancel(error: any): boolean {
  return error?.code === 'ERR_REQUEST_CANCELED';
}

export async function getAppleCredential(): Promise<{
  credential: OAuthCredential;
  authorizationCode: string | null;
  fullName: string | null;
}> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );

  const result = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: hashedNonce,
  });

  if (!result.identityToken) throw new Error('No identity token from Apple');

  const credential = new OAuthProvider('apple.com').credential({
    idToken: result.identityToken,
    rawNonce,
  });

  // Apple only returns the name on the very first authorization.
  const fullName = [result.fullName?.givenName, result.fullName?.familyName]
    .filter(Boolean)
    .join(' ') || null;

  return { credential, authorizationCode: result.authorizationCode, fullName };
}
