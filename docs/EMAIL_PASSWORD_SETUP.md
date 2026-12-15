# Email + password sign-in: Supabase settings

Status: code IMPLEMENTED and unit-tested (6 tests, tsc clean, full suite 383 pass). NOT tested against the live Supabase project or on a device. No new native build is needed: it is JavaScript only.

Code: `src/core/auth/email-api.ts`, `features/auth/auth-service.ts` (`signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`), screens in `AuthScreens.tsx` (Login > Email tab, Create account > Email tab, `(auth)/reset-password`).

## Supabase dashboard (Authentication)
1. Sign In / Providers > **Email**: enabled. Choose **Confirm email** on or off:
   - ON (recommended): after sign-up the app says "open the link we sent, then log in". Needs working email sending (Supabase's built-in sender is limited to a few emails per hour: set a custom SMTP in Authentication > SMTP Settings before launch).
   - OFF: the person is signed in at once.
2. Minimum password length 8 (the app also requires 8).
3. **Forgot password uses a 6-digit code, not a link.** Authentication > Email Templates > **Reset Password**: replace the body with a message that contains `{{ .Token }}`, for example:
   `Your Mera Brij password reset code is {{ .Token }}. It expires in one hour. If you did not ask for it, ignore this email.`
   (Without this the email contains only a link, which the app does not handle.)
4. Optionally also edit the **Confirm signup** template. The link there only needs to open a page that says the email is confirmed (Site URL).

## Behaviour
- Wrong email or password: one message for both (no hint which). Unknown email on "Forgot password" looks the same as a known one.
- Same email as a Google account: Supabase links them when the Google email is verified; otherwise they stay separate accounts.
- Remember me off: the session is kept only until the app closes (same as phone sign-in).
