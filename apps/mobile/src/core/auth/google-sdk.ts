import { Platform } from 'react-native';
import type { GoogleConfig, GoogleSdkLike } from './google-api';

/**
 * Google client IDs from the Firebase project (Authentication > Sign-in method > Google, or Google Cloud Console
 * > Credentials). Public identifiers, not secrets. `EXPO_PUBLIC_*` values are inlined at bundle time only for
 * literal property accesses, so each is referenced explicitly.
 *  - EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: the "Web client" OAuth ID (needed on Android and iOS; also entered in Supabase).
 *  - EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: the iOS client ID (iOS only).
 */
export function getGoogleConfig(): GoogleConfig | undefined {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId) return undefined;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  // On iPhone, Google needs the iOS client ID (and the URL scheme made from it); without it the button would only fail.
  if (Platform.OS === 'ios' && !iosClientId) return undefined;
  return { webClientId, ...(iosClientId ? { iosClientId } : {}) };
}

let sdk: GoogleSdkLike | undefined;
let tried = false;

/**
 * The native Google Sign-In module, loaded on first use. A build without the native module (Expo Go, or a development
 * build made before this feature) simply has no Google sign-in: this returns undefined and the screen says it is unavailable.
 */
export function getGoogleSdk(): GoogleSdkLike | undefined {
  if (tried) return sdk;
  tried = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
    const g = mod.GoogleSignin;
    sdk = {
      configure: (o) => g.configure(o),
      hasPlayServices: () => g.hasPlayServices({ showPlayServicesUpdateDialog: true }),
      signIn: async () => {
        const r = await g.signIn();
        if (mod.isSuccessResponse(r)) return { type: 'success', data: { idToken: r.data.idToken, user: { name: r.data.user.name, email: r.data.user.email } } };
        return { type: 'cancelled', data: null };
      },
      signOut: () => g.signOut(),
    };
  } catch {
    sdk = undefined;
  }
  return sdk;
}
