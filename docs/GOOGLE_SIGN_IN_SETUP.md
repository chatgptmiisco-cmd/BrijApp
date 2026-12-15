# Google sign-in: one-time setup (Firebase + Supabase)

Status: code IMPLEMENTED and unit-tested (7 tests, tsc clean, Expo config resolves). NOT tested on a device: it needs the steps below and a new native build.

## How it works
1. The phone shows Google's own account chooser (`@react-native-google-signin/google-signin`, native).
2. Google returns an ID token. The app sends it to Supabase Auth (`signInWithIdToken`, provider `google`).
3. Supabase creates or finds the account and returns the same kind of session as phone sign-in. Accounts, sessions and row-level security stay in Supabase; Firebase supplies the Google client IDs and the Android config.

Why not Firebase Auth itself: all data rules (`auth.uid()`) belong to Supabase users. A second account system would not match them.

Code: `src/core/auth/google-api.ts` (exchange + error mapping, tested), `google-sdk.ts` (native module, loaded lazily), `features/auth/auth-service.ts` (`signInWithGoogle`), the Google button on the login, email and sign-up screens.

## Steps for the owner
**Firebase / Google Cloud** (Firebase console > Project settings, and Authentication > Sign-in method > Google > enable)
1. Add Android apps for each package you build: `com.merabrij.app` (production), `com.merabrij.app.staging` (preview), `com.merabrij.app.dev` (development).
2. For each, add the SHA-1 of the key that signs that build. Get it with `npx eas-cli credentials` (Android > keystore). For a Play Store build also add the **Play App Signing** SHA-1 (Play Console > App integrity). A missing SHA-1 shows as `DEVELOPER_ERROR` on the phone.
3. Add an iOS app with bundle ID `com.merabrij.app` (and the `.staging` / `.dev` ones you use).
4. Open Google Cloud Console > APIs & Services > Credentials (same project). Note the **Web client** OAuth ID (created by Firebase automatically) and the **iOS client** ID.

**Supabase** (Dashboard > Authentication > Sign In / Providers > Google)
5. Enable Google. Client ID = the **Web client ID**; client secret = that web client's secret (paste it in the dashboard only).
6. Turn on **Skip nonce checks** (the native SDK's token has no nonce) and add the web client ID to the authorized client IDs list. Without this Supabase answers "Unacceptable audience" / nonce errors.

**App configuration** (public identifiers, not secrets)
7. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` for iPhone) in `apps/mobile/.env` and as EAS environment variables for the development, preview and production environments. The iOS URL scheme is derived from the iOS client ID automatically.
8. Optional: Firebase's `google-services.json` may be placed at `apps/mobile/google-services.json` (git-ignored) or uploaded as the EAS file variable `GOOGLE_SERVICES_JSON`. Sign-in does not need it; if you use it, it must contain every package name you build.

**Build**
9. A new native build is required (the app version is now 1.1.0 so OTA updates cannot reach older builds). Expo Go and the old development build show "unavailable" for Google, by design.

## Test on the phone
Tap "Continue with Google" on Login: account chooser opens, choose an account, you land on Home with the name from Google; reopen the app, still signed in; sign out and in again shows the chooser. Closing the chooser shows no error. Airplane mode shows the network message.

## Known limits
- First sign-in with Google creates an account even from the Login screen (Supabase creates users on first Google sign-in).
- A person who signed up with phone and then uses Google gets a separate account unless Supabase "manual linking" is added; no account merge exists (same rule as guest data).
- Not tested on any device or iPhone; iOS code has not been compiled.
