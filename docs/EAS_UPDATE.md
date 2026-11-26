# EAS Update (over-the-air JS updates)

Status: **configured and linked** to EAS project `@miiscoapp/mera-brij`
(ID `ec4da5c6-95ef-4fb7-bbfb-d370a34231f4`, owned by the personal account `miiscoapp`). Updates are enabled in
`app.config.ts`. **No build has been made and nothing has been published yet**, so no device can receive an update.
Note: the app `slug` must stay `mera-brij` to match the EAS project.

## What is already set up

- `expo-updates` installed (`apps/mobile`, SDK 58).
- `app.config.ts`: runtime version policy `appVersion`; `updates` block that is enabled only when
  `EAS_PROJECT_ID` is set; checks on launch but never blocks startup (`fallbackToCacheTimeout: 0`), so
  offline users open the app instantly and get a downloaded update on the _next_ launch.
- `eas.json` build channels: `development` (env `dev`), `preview` (env `staging`), `production`.   `app.config.ts` contains the project ID and owner as plain values (EAS CLI must find them there; it does not read
  `.env`, and EAS variables live inside the project). `EAS_PROJECT_ID` / `EAS_OWNER` env variables only override them.
- Scripts in `apps/mobile/package.json`: `npm run update:preview`, `npm run update:production`. Each sets
  `EXPO_PUBLIC_APP_ENV` to match its channel, because `eas update` does not read `eas.json` build env.

## Remaining owner steps (needs your Expo account)

1. ~~Create the EAS project and set `EAS_PROJECT_ID`~~ — done.
2. Make new **development/preview/production builds** (`npx eas-cli build --profile preview --platform android`).
   Updates only reach builds made _after_ the project was linked; older builds cannot receive them.
3. Publish: `npm run update:preview -- --message "what changed"` from `apps/mobile`.

## Rules that keep updates safe

- **Native change = new build.** If you add or change a native package, a config plugin, a permission or
  anything in `app.config.ts` that affects native code, bump `version` in `app.config.ts` and make a new build.
  An update reaches only builds with the same `version`; this stops JS that expects new native code from
  running on an old binary.
- **Channel = environment.** `preview` builds use the staging backend, `production` builds the production
  backend. Never publish to `production` from a machine whose `.env` points at a test backend: the bundle
  embeds `EXPO_PUBLIC_*` values at publish time. Until a separate production Supabase project exists, treat
  the `production` channel as unused.
- **Roll back** by republishing the previous good commit to the channel (`npx eas-cli update:republish`) or
  rolling back from the Expo dashboard.
- Updates change JS and assets only. Store review rules for the stores still apply to what an update changes
  (no new features that bypass review of permissions or declared data use).

## Not verified

No update has been published or received on a device. Update download, apply-on-next-launch, offline start and
rollback are **NOT RUN** and need a real build plus the EAS project.
