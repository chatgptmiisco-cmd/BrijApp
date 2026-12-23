# Sign in with Apple — setup and status

Mirrors Google sign-in (`docs/GOOGLE_SIGN_IN_SETUP.md`): iOS shows Apple's own sheet, Apple returns an identity token,
and `supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce })` turns it into a Supabase session. Accounts and
row-level security stay in Brij's own Supabase project.

## Code

| Piece | File |
| --- | --- |
| Token exchange, nonce, failure mapping (unit-tested) | `apps/mobile/src/core/auth/apple-api.ts`, `apple-api.test.ts` |
| Native module loader (iOS only; `undefined` on Android / Expo Go) | `apps/mobile/src/core/auth/apple-sdk.ts` |
| `authService.signInWithApple()`, `isAppleAvailable()` | `apps/mobile/src/features/auth/auth-service.ts` |
| Apple's own button, shown only when available | `AppleButton` in `features/auth/AuthParts.tsx`; placed under Google on log in (phone and email) and sign up |
| Capability and plugin | `apps/mobile/app.config.ts` (`ios.usesAppleSignIn`, `expo-apple-authentication`) |

Security: a fresh random nonce per attempt; Apple gets its SHA-256, Supabase gets the raw value. Apple sends the person's
name only on the FIRST sign-in; it is saved to the profile then (same rule as Google). Cancelling the sheet shows nothing.

## One-time setup (owner)

1. **Apple Developer > Identifiers**: for each bundle ID (`com.merabrij.app`, `.staging`, `.dev`) enable **Sign in with
   Apple**. EAS normally syncs this capability on the next iOS build (`eas build --platform ios`); confirm it is ticked.
2. **Supabase > Authentication > Providers > Apple**: enable it and put all bundle IDs in **Client IDs**, comma separated:
   `com.merabrij.app,com.merabrij.app.staging,com.merabrij.app.dev`. Native sign-in needs no secret key or Services ID.
3. Build iOS: `eas build --platform ios --profile preview` (a new native build; `version` is now 1.3.0, so `eas update`
   will not reach older installs).

## Also needed for a working iPhone build

- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (see the Google doc). Without it an iOS build is made **without** Google sign-in and
  the Google button is hidden on iPhone (the Google plugin would otherwise fail the iOS build). Apple, phone and email
  sign-in still work.
- Apple App Store rule 4.8: Apple sign-in must be offered when Google is. It is.

## Not verified / known limits

- NOT RUN: nothing was built or run on an iPhone or simulator (this machine is Windows; iOS config plugins cannot even be
  prebuilt here). The Apple flow is verified only by unit tests with fakes (458 mobile tests pass).
- Deleting an account removes Brij's data but does **not** revoke the Apple token. Apple review guideline 5.1.1(v) expects
  revocation for Apple sign-in accounts; that needs a server call with an Apple private key (Apple REST `auth/revoke`).
  Add it to the delete-account flow before store submission.
- "Hide My Email" users get a private relay address; any email the app sends reaches them only through Apple's relay.
