# Known limitations, open decisions and specification conflicts

Last updated: 2026-11-26 (Phase 01). Entries are removed only when resolved with evidence.

## A. Owner decisions / external dependencies still open

| Item                                                   | Blocks                       | Notes                                                                                                                             |
| ------------------------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Final bundle ID / package name, brand and domain       | Store submission, deep links | `com.merabrij.app` is a placeholder (ADR-005). Spec §29.5 notes a similar app name already exists.                                |
| Apple Developer account / macOS access                 | iOS build and verification   | iOS cannot be built or run on this Windows machine. Phase 01 iOS exit evidence is **NOT RUN**. EAS cloud builds need the account. |
| EAS project (`projectId`, `updates.url`)               | OTA updates, EAS builds      | EAS CLI is signed in on this machine, but no project is linked; nothing was created or built in the cloud.                        |
| SMS/OTP provider (India DLT sender/template)           | Phase 03 real OTP            | OTP integration stays explicitly blocked until chosen.                                                                            |
| Map provider (ADR-008)                                 | Phase 06 map display         | Recording is map-independent by design.                                                                                           |
| Supabase projects (staging/production), hosting region | Phase 04 non-local backend   | Docker and Supabase CLI are not installed here; local Supabase (Phase 04) needs Docker Desktop.                                   |
| Brand fonts, icons, splash, illustrations              | Phase 02                     | Icon/splash are now an original, generated peacock-feather design (`tools/generate-icons.py`) — **a first draft for owner approval, not final branding**. Fonts/art need licensing (see CONTENT_ASSET_REGISTER.md).                 |
| Radha-Krishna painting licence                         | Any public build             | Owner-supplied, source unknown. Treated as placeholder until cleared.                                                             |
| Surveyed place coordinates, story scripts, narration   | Phases 05, 07, 08            | None exist. Development fixtures will be labelled synthetic.                                                                      |
| Real coordinators, moderators, verified NGOs           | Phases 10–11 real pilots     | Features stay private/synthetic until authorised operations exist.                                                                |
| Legal/finance/store/provider approvals for donations   | Phase 12 live money          | Sandbox/UI only; live donations disabled.                                                                                         |
| Hindi/Hinglish/**Gujarati** copy review                             | Public release               | Phase 02 copy is an assistant-written draft; spiritual terms need native-speaker review.                                          |
| Local-database encryption                              | Privacy review               | Not implemented (ADR-004).                                                                                                        |

## B. Phase 01 technical limitations

- **Real-device evidence.** See `docs/DEVELOPMENT_PROGRESS.md` for exactly which platform checks were
  executed. Anything not listed there has **not** been run. No physical phone has been used.
- `npm audit` reports 3 moderate advisories (a `minimatch` ReDoS reached through `expo` →
  `@expo/fingerprint`, build tooling only, not shipped in the app). The suggested "fix" downgrades
  Expo to SDK 52, which is rejected. Re-check on each Expo patch release.
- ESLint is pinned to 9.39 because `eslint-plugin-react` does not yet support ESLint 10 (ADR-006).
- The Phase 01 screen is an **internal diagnostics screen**, not product UI. It must be replaced in
  Phase 02 and never reach a public build.
- Android permissions: production builds request only `INTERNET` and `VIBRATE`. Location, audio,
  notifications, camera and background modes are deliberately NOT configured yet (added in the
  phases that need them, with contextual explanations).
- The Hermes/New-Architecture runtime and `expo-sqlite`'s bundled SQLite version were not exercised on
  iOS. Migration SQL avoids features newer than SQLite 3.35 (no `STRICT` tables).
- Pure-logic tests run on Node, not on Hermes. `atob` (used by key detection) exists on both, but
  on-device behaviour must be confirmed by the diagnostics screen and Phase 03 checks.

## C. Specification conflicts to resolve with the owner (not silently chosen)

Found while reading `PRODUCT_SPEC.md`, `ARCHITECTURE.md` and `ROADMAP.md`. Until resolved, the
implementation follows the precedence in the owner's prompt (latest prompt > roadmap > spec >
architecture).

1. **Bottom tabs.** Spec §4.2: Home | Yatra | Parivar | Seva | Profile. Architecture ADR-017, roadmap
   Phase 02 and the owner's prompt: Home | Explore | Yatra | Parivar | Profile. **Following the
   prompt (Explore tab; Seva reached from Home).** Seva therefore has no tab of its own.
2. **Palette.** Spec §4.1 vs the owner's four-theme sheet. Following the owner's sheet (ADR-003).
3. **Two payment/NGO models.** V1 (`payment_orders`, `seva_organisations`, `partner_verifications`,
   `seva_opportunities`, `/payments/orders`) and V2 (`donation_orders`, `ngo_applications`,
   `seva_campaigns`, `/v2/campaigns/{id}/donation-orders`) coexist; spec §28.1 says only "extend the
   shared payment model if possible". Phase 04/11/12 must pick one canonical schema and record it as an ADR.
4. **API "v2" naming** denotes the spec version, not an API breaking change; decide a real API
   versioning scheme in Phase 04.
5. **Gap rule vs displacement filter (spec §7.5).** A >60 s gap breaks a segment, but a 5–10 m
   displacement filter produces no callbacks while a pilgrim rests. Resting must not be classified as
   an interruption. To be settled with field data in Phase 05.
6. **Speed outlier threshold 3.5 m/s** would filter cyclists, which §23.1 says are supported.
7. **Battery gates inconsistent:** ≤15 points/4 h (Yatra) vs ≤8 points/hour (combined).
8. **Shravan field-gate statistics.** 30 negative encounters cannot demonstrate a ≤2% false-trigger
   rate (zero failures in 30 only bounds it near 10%); about 150 clean negatives are needed.
9. **Quiet hours (21:00–08:00) vs user-set dawn reminders** (Sankalp, parikrama). User-scheduled
   reminders must be exempt from the default quiet window.
10. **Foreground-service notification text** ("accurately reflects active purposes") vs "no religious
    activity on the lock screen". Use neutral wording by default.
11. **SEV-07 occasion reminders** may hold children's dates despite the adults-only stance.
12. **Sankalp seva credit:** `ATTENDED` vs `COMPLETED` states and the dispute window are undefined (SAN-T05).
13. **"Mandali"** communities appear in later sections but §8 models only city communities.
14. **Retention table (§15.1)** omits passport visits, sankalp logs, listening history, NGO evidence.
15. **Admin-less operations (roadmap):** real content, moderation and NGO verification before Phase 17
    need an authorised scripted workflow that still honours two-person approval and audit.
16. **Notifications infrastructure** is scheduled in Phase 13 but needed by Phases 09–10; it is pulled
    forward (local reminders in Phase 09, push registration when Parivar needs it).
17. **DPDP gazette citation (R5)** is unverified; counsel must confirm.

## D. Honest platform limits (carried from the spec)

GPS measures device movement, not worship. No claim is made that recording survives force-stop,
reboot or aggressive OEM battery management; recovery is honest gap-labelling. Background location
and background audio behaviour will be validated on real devices in Phase 05/16 before any claim.

## E. Yatra recording — device-only risks (Phase 06)

- Background location, the foreground-service notification and boot behaviour are **unverified on any
  device**. The Android manifest gains `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`,
  `POST_NOTIFICATIONS` and (from the task manager) `RECEIVE_BOOT_COMPLETED`. Google Play requires a
  background-location declaration and a justification video before release (owner/legal step).
- iOS permission strings are English only until localised `InfoPlist` strings are added (Phase 15).
- Tracking thresholds (5 s / 5 m sampling, 60 s gap, 30 m rest radius, 3.5 m/s speed limit, accuracy
  bands) are hypotheses; the 2 km synthetic-walk accuracy test is not field evidence.
- No map, no photos, no image share card yet; sharing is a text message with a preview.
- Reminders for Sankalp and notification infrastructure are still not built.

## Functionality-first round 1 (2026-11-27)

- **Export size:** the export is shared as text through the system share sheet. Above roughly 600,000 characters the raw GPS
  points are left out and the file says how many (`journeyPointsOmitted`). A full export needs a file-sharing module (native,
  new build).
- **Yatra credit:** a journey is credited only if a linked, active goal exists when it is saved. Journeys saved earlier are not
  back-credited; a goal paused at save time is not credited. The server `sankalp_definitions` table has no `credit_source`
  column yet and the sync mapper does not send it (needs a server migration when sync is enabled).
- **Local deletion** removes data on this phone only. Cloud data and the account cannot be deleted until sign-in and the backend
  deletion workflow exist; the external web deletion URL required by the stores is not built.


## Journey photos
- Local only: not backed up or synced, so they are lost with the phone. Not included in the export file.
- Not device-verified; needs a new development build.

## Maps
- Needs a new native build; older development builds show the route-only view.
- OpenFreeMap has no uptime guarantee and sees the viewer IP and the areas viewed. Dark themes use the light style for now.
- No offline basemap downloads (provider limits cannot be enforced; see OFFLINE_MAP_POLICY.md).
- Map labels come from OpenStreetMap data and are not translated or reviewed by Mera Brij.
- GPS sampling values are untuned hypotheses; no field evidence yet.

- Sacred-place markers need a reviewed catalogue (names per language, coordinates, reviewer); until then the map shows none.
- Coordinator consumers: the fix bus runs only in the app JS runtime; a cold background runtime has no Shravan/Passport consumers.
- Expo packages are 8 patch versions behind the 58.1 set (expo install --check).

## Shravan / Passport previews
- Development builds only; staging and production show "not available". The test tone is not content. QR scans cannot be verified until the server verifier and partner public keys exist; a scan is never a visit.
- Listening history and scans are local only (not synced, not yet in the data export file).

- The share image has no unit test (it is native capture); the route outline uses the same tested projection as the route-only view.

- Passport manual visits are dev-only; a visit is a memory, never proof of presence.
- Goal edits do not rewrite history: past periods are judged against the new target when shown.

## Shravan sample stories
- Unreviewed placeholder text; replace with reviewed scripts and rights-cleared recordings. Phone voices vary by device and language; Gujarati and Hindi voices may need installing. Background/locked-screen speech is not guaranteed.

## Content library
- Content added in the Content manager is local to one phone, in dev builds only; there is no sync, review or publishing. Sample content is placeholder text and invented organisations. Joining, attending and interest in the Parivar/Seva previews are not real and notify nobody.
- No audio pack support: stories are read by the phone voice.

## Screen refactor
- Thumbnails are the app's own illustrations, not photographs. Shravan length is an estimate. Parivar/Seva actions are local-only. Explore, Yatra, History, Sankalp, Home and Profile are not yet re-laid-out to the mockups.

## Premium UI
- Artwork is still mostly vector; only one painting exists. No screenshot comparison with the references has been done. Several reference features are intentionally absent (see docs/design/DESIGN_SYSTEM.md).

- Explore shows no distances, routes or map. The new maroon is not yet in the native splash screen or notification accent (native rebuild). Visual match with the references is unverified.

## Phone one-time-code login
- Implemented client-side and as a Supabase Edge Function; NOT deployed, NOT tested against the live project or on a device. Unit tests use a fake auth client only; the Edge Function has no test and has never run. No code has been sent to a real phone.
- Design: Supabase Auth (Brij's own project) generates and checks the code; the Send-SMS hook `supabase/functions/send-whatsapp-otp` delivers it on WhatsApp through Meta's Cloud API. Kundali AI's server and database are NOT used. Supabase's Phone provider was DISABLED when last checked, and the hook, its secrets and an approved WhatsApp template are not set up, so login and sign-up report an error until the owner does that.
- WhatsApp needs a Meta Cloud API access token, phone-number id and an approved authentication/utility template under the SAME WhatsApp Business Account (a template approved for another business cannot be reused). The owner must supply these as Supabase secrets; none are in the repo. WhatsApp-only delivery means people without WhatsApp cannot sign in.
- Login refuses a number with no account ("sign up first"); sign-up (name + mobile) creates the account, and on an existing number just signs that person in. The optional email field was removed from sign-up because nothing stores it (needs a schema change), and the password field was dropped. Email+password, Google and password reset are not connected and say "unavailable". The Terms checkbox links to the Privacy screen; there is no separate Terms document.
- Signing in switches to a separate local owner. Journeys, sankalps and other guest data stay under the guest owner and are NOT merged or shown after login; they return on log out. The confirmed guest-merge screen is not built.
- Only the refresh token and user id are kept in the secure store (only if "Remember me" is on); the Supabase session is not restored on restart, expiry is not detected, and cloud sync still runs as anonymous.
- Login and log out are refused while a journey is being recorded.
- New hi/hinglish/gu strings need native-speaker review.
- Owner decision (no guest role): the app now requires a signed-in account. After the splash (and first-run onboarding) a signed-out person goes to Login; the tab screens redirect there too. This reverses PRODUCT_SPEC's browse-as-guest rule. Because sign-up is not connected yet, a person with no existing Kundali AI account cannot get into the app. A hidden local guest container still exists internally only to hold pre-login data; it is never offered to the user.

## Profile name and photo
- The name and profile photo are kept only on this phone (name in local preferences, photo as a 512 px JPEG with metadata removed in the app's document folder, per account owner). They are not uploaded or synced and are lost if the app data is cleared. The phone number cannot be edited (it is the login). The default picture is a painted sunrise, lotus and feather, not a photo of a person. Not verified on a device; new hi/hinglish/gu strings need native-speaker review.

## Cloud save to the person's own Supabase account (2026-12-08)
- Owner decision: data is saved to Supabase. Built (push only, NOT tested against the live project or on a device; the queue-building logic has unit tests): after sign-in the app queues and sends consent events, sankalps and their events, every SAVED journey (manual or GPS, with route points in batches of 200) and the profile name, through the durable outbox. It re-runs at app start, when the app returns to the front, every minute, and after saving a journey/sankalp entry.
- Saved to the cloud: `consent_events`, `sankalp_definitions`, `sankalp_events`, `yatra_sessions`, `yatra_points`/`yatra_segments` (via `upload_yatra_batch`), `profiles.display_name`.
- NOT saved to the cloud yet: journey photos and the profile photo (no storage bucket), Passport visits and QR scans, Shravan listening history, Content-manager items, Parivar/Seva choices, theme/language preferences, and edits made after a journey was first queued (journey name/note edits, sankalp edits other than a new version).
- Not built: restoring data on a new phone or after reinstall (nothing is read back), deleting cloud data when "Delete my data" is used, account deletion, conflict handling between two phones. A rejected item is parked as "needs attention" and not shown in the UI yet.
- Data made before sign-in stays under the old guest owner and is not uploaded (no merge flow).
- Consent removed (owner decision 2026-12-08): there is NO "save to my account" consent step any more (prompt and Privacy switch removed; the app sends without checking). This reverses the earlier privacy design and PRODUCT_SPEC AUTH-04 for cloud data, including route points. Server side: migration `20261208100000_cloud_save_without_consent_gate.sql` makes `has_consent('cloud_backup')` mean "signed in". It is written but was NOT applied to the project at the time of writing (apply with `npx supabase db push --remote`); until it is applied the database still refuses uploads that have no consent record. Analytics/marketing consent is unchanged. Legal review of storing location data without a consent step is the owner's responsibility.

## Always-on location: nearby places and daily distance (2026-12-08)

Owner request: track location all the time, also with the app closed, to add up distance and suggest the
places of the town the person is in. Built as an opt-in switch (Profile > Nearby places and distance),
off until the signed-in person turns it on after reading the explanation on that screen.

- **Not tested on any phone.** The background task, the foreground-service notification and the OS
  permission flow behave differently across Android versions and makers' battery settings. Nothing here
  claims it survives them. Real-device testing is required (drive/walk with the screen locked and the app
  swiped away; repeat on at least one Xiaomi/Oppo/Vivo/Samsung phone).
- **"App closed" means swiped away, not force-stopped, and not after a restart.** While it is on, Android
  shows a permanent notification (required for a foreground service). If the person force-stops the app,
  or the phone restarts, nothing runs again until the app is opened once (the app restarts it on launch
  and whenever it comes to the front). Android 14 and many makers also limit background work.
- **Town centres and radii are approximate** (`core/presence/regions.ts`), written from general knowledge,
  not surveyed or checked on site. They only choose which town's suggestions to show.
- **Temple lists (added 2026-12-08):** the owner's 44 Braj towns are in `core/presence/braj-towns.ts`, with
  a built-in temple list for the towns where I was confident of the names (names only, English and Hindi;
  Gujarati and Hinglish show the English name). Many small towns have an EMPTY list because no name was
  confident enough: that means "not added", not "none". All temple names and all town centres were written
  from general knowledge and are NOT reviewed by a local person; the app says so on the page. Only 15 towns
  have a centre, so only those can be recognised from the phone's location; the rest appear on the Braj towns
  page only. Places added to the place library (samples only in preview builds) are merged in.
- **Brij Towns pages (2026-12-08):** Explore has a Brij Towns row, one banner (the town you are in, or the
  Brij Towns invitation), "Places in <town>" and "Sacred Places Near You" (places of the nearest towns, never
  the current one). Pages: `/brij-towns`, `/town`, `/nearby`, `/temple`. There are NO photographs: every town and
  place gets a painted picture drawn in code (`components/TownArt.tsx`), chosen from its name, so the same
  name always gets the same picture and two places can look alike. Real photos would need to be supplied.
  The Explore banner's destination ("Govardhan Parikrama, 21 km") exists only for Govardhan
  (`core/presence/routes.ts`): the commonly quoted length, written from general knowledge and not checked or
  surveyed; "Explore Route" just opens Yatra (no route line or map). Other towns show no destination.
  Explore no longer lists stories or library places (they have their own pages).
  Distances in "Sacred Places Near You" are between TOWN CENTRES (approximate) and are shown as "About N km",
  not as the distance from the phone. The banner has no "destination / route" line because no routes exist as
  content. "I visited" on a place of the built-in list saves a self-recorded Passport visit with an id like
  `c:vrindavan:banke-bihari-temple`; those visits do not count towards the library-based Passport progress.
  Not yet checked on a device.
- **What is kept:** distance per day, the town, and one overwritten "last position". No route, no trail.
  All of it stays on the phone: it is NOT uploaded to Supabase and is not restored on a new phone yet. It is
  included in "Download my data" and removed by "Delete my data".
- **Distance** uses hypothesis thresholds (`core/presence/distance.ts`): poor fixes ignored, gaps over 30
  minutes and speeds over about 200 km/h add nothing. It will differ from a Yatra recording and has not been
  compared with real trips.
- **Store/privacy:** continuous background location needs the Google Play background-location declaration
  and an in-app prominent disclosure (the explanation on the settings screen is meant to serve as this, but
  it has not been reviewed against the current policy), a matching privacy policy, and the iOS "Always"
  purpose string (updated in app.config.ts; needs a native rebuild). Battery use is higher.
- **Unsolved by design:** if a journey is interrupted while the app is in the background the always-on
  task is not restarted until the app returns to the front.

## Naam Jap page (2026-12-08)

- The jap goal page follows design board 18: name picker (Radha, Krishna, Ram, Shiv, Hanuman), the glowing name on the
  big button, tap animation (ring, floating name and a lotus/bow/spark), gold beads when a mala completes, a stats
  card, one Undo button, a day-by-day history and the calendar. All motion stops with the phone's "remove animations"
  setting. Not yet checked on a device.
- The chosen name is saved per goal in the owner's local preferences (`jap.name.<goal id>`), only on the phone; it is
  not synced and is not removed when only the goal is deleted (it goes with "Delete my data"). A goal that never had
  a name chosen uses the name in its title (for example "Ram ...") and otherwise Radha.
- Krishna, Shiv and Hanuman colours and the Ram/Radha palettes are the developer's choice, not owner-approved
  designs. The board's pulsing "next bead" and the pencil button in the page header are not built (Edit name and
  target is in the list at the bottom).
- Hindi, Hinglish and Gujarati strings added for this page have not been reviewed by a native speaker.
