# Push notifications: what is built and the one-time setup

Status: IMPLEMENTED and unit-tested (app 14 tests, send function 8 tests, tsc clean, full app suite 400 pass). NOT tested on a phone, not deployed. Android first; iPhone needs an Apple developer account and an APNs key (not available yet).

## What it does
- **Asked once, right after login or sign-up** (`PushBridge` > `offerOnce`): the phone's notification permission prompt appears about 1.5 seconds after a person signs in, and only if this build can do push, they have not already chosen in Settings and it was not asked before. Allowing registers the phone; refusing is remembered and not asked again. A guest is never asked.
- **Settings > Notifications** stays the place to turn it on or off later.
- The phone gets an Expo push token and saves it to the person's account (`public.push_tokens`, several phones per person allowed). Turning off or logging out removes it; the server also deletes tokens the push service reports as dead. Guests (not logged in) cannot receive push.
- A tapped notification can open an in-app screen (`data.route`, plain app paths only; web addresses are ignored).
- The server sends through the **send-push** Edge Function (Expo push service -> Firebase Cloud Messaging on Android). Keep messages generic: no names, places, amounts or religious activity (they show on the lock screen).

Code: `src/core/push/*` (service, prefs, PushBridge), `features/settings/NotificationsScreen.tsx`, `supabase/migrations/20261217000000_push_tokens.sql`, `supabase/functions/send-push` and `_shared/push.ts`, `app.config.ts` (Firebase file guard).

## One-time setup (you)
1. **Database.** Apply the migration `20261217000000_push_tokens.sql` (additive: one table, two functions). The project is shared by dev, staging and production, so this changes the production database; review it first. `supabase db push`, or paste the file into the SQL editor.
2. **Firebase file in builds.** Firebase > Project settings > your Android apps > download `google-services.json` (it must list all three packages: com.merabrij.app, .staging, .dev). Builds run in the cloud and cannot see git-ignored files, so upload it as an EAS file variable:
   `eas env:create --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --environment development --environment preview --environment production --visibility sensitive`
   If it lacks the build's package, `app.config.ts` skips it with a warning and push reports "unavailable" in that build.
3. **FCM credentials per Android package.** Firebase > Project settings > Service accounts > Generate new private key (a JSON file; never commit it). Then, for each of the three packages (run with `EXPO_PUBLIC_APP_ENV` set to dev, staging, production in turn): `eas credentials` > Android > the profile > Google Service Account > Manage your Google Service Account Key for Push Notifications (FCM V1) > upload the file.
4. **Deploy the sender.** `supabase functions deploy send-push --no-verify-jwt`, then `supabase secrets set PUSH_SEND_SECRET=<a random string of 32+ characters>`. Keep that secret out of chat and git.
5. **New native build** (Firebase file and the notifications setup are native). Old builds show Notifications as unavailable.

## Test
1. On a real phone (not an emulator): log in, Settings > Notifications > turn on, allow. Supabase > Table Editor > `push_tokens` should show a row for your user.
2. Send yourself one (PowerShell; replace the placeholders, user id is in Authentication > Users):
   `Invoke-RestMethod -Method Post -Uri https://<project>.supabase.co/functions/v1/send-push -Headers @{'x-push-secret'='<secret>'} -ContentType 'application/json' -Body '{"userIds":["<user-id>"],"title":"Mera Brij","body":"Hari bol! A small test.","route":"/settings/notifications"}'`
   Expected: `{"sent":1,"failed":0,"removed":0}`, the phone shows it, tapping opens Settings > Notifications.
3. Turn it off: the row disappears. Log out: the row disappears; log in again and it is registered again if it was on.

## Not built yet (from PRODUCT_SPEC 10.2)
Quiet hours (21:00-08:00), a weekly frequency limit, per-category controls (RSVP, seva, announcements, marketing), an outbox that creates messages from events, an in-app notification list, and iPhone push. Today a message is sent only by calling send-push yourself or from a trusted backend job.

## My Seva: "your organisation request was decided"
When an admin approves or rejects an organisation request in the admin console (Feedback & Moderation > Applications), the console calls the **seva-review-notify** Edge Function, which sends one push to the applicant's registered phones ("Good news: your organisation request was approved. Tap to see it." or "...has been reviewed..."). Tapping opens My Seva > My requests. The message carries no name or place.
- Deploy once: `supabase functions deploy seva-review-notify` (JWT verification stays ON; it checks that the caller is an owner, content manager or support admin; no extra secret).
- It only works for people who turned on Settings > Notifications on a build with the push setup above (Firebase file, FCM credentials, new native build). Otherwise the console says no notification was sent, and the person sees the result in My requests when they open it.
- Only a decision made in the last hour can be announced (a repeated call later does nothing).
