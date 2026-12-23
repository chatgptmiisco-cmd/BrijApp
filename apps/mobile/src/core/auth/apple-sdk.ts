import { Platform } from 'react-native';
import type { AppleSdkLike } from './apple-api';

let sdk: AppleSdkLike | undefined;
let tried = false;

/**
 * The native Apple sign-in module, loaded on first use. Apple sign-in exists on iOS only: on Android, in Expo Go, or in a
 * build made before this feature, this returns undefined and no Apple button is shown.
 */
export function getAppleSdk(): AppleSdkLike | undefined {
  if (tried) return sdk;
  tried = true;
  if (Platform.OS !== 'ios') return undefined;
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const Apple = require('expo-apple-authentication') as typeof import('expo-apple-authentication');
    const Crypto = require('expo-crypto') as typeof import('expo-crypto');
    /* eslint-enable @typescript-eslint/no-require-imports */
    sdk = {
      isAvailable: () => Apple.isAvailableAsync(),
      randomNonce: async () => {
        const bytes = Crypto.getRandomBytes(32);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      },
      sha256: (value) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
      signIn: async (hashedNonce) => {
        try {
          const credential = await Apple.signInAsync({
            requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
            nonce: hashedNonce,
          });
          const full = credential.fullName ? Apple.formatFullName(credential.fullName).trim() : '';
          return { type: 'success', identityToken: credential.identityToken, fullName: full || null };
        } catch (e) {
          if (typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ERR_REQUEST_CANCELED') return { type: 'cancelled' };
          throw e;
        }
      },
    };
  } catch {
    sdk = undefined;
  }
  return sdk;
}
