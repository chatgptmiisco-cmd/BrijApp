# Alternate app icons

Profile > Settings > Appearance > **App icon**: 22 alternate launcher icons (10 Signature, 12 Festival) plus the default.
Mobile only. No Supabase, admin, remote configuration or festival scheduling (all deliberately out of scope).

## Parts

| Part            | Where                                | Job                                                                                                                                                                                         |
| --------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Asset generator | `tools/generate-app-icons.py`        | From the 22 master PNGs makes the iOS masters, Android adaptive + legacy resources and gallery thumbnails. Run by hand (needs Pillow); outputs are committed.                               |
| Config plugin   | `apps/mobile/plugins/app-icons/`     | At prebuild: Android `<activity-alias>` per icon (launcher entry moves from `MainActivity` to `.AppIcon_default`), iOS `<id>.appiconset` + `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES`. |
| Native module   | `apps/mobile/modules/expo-app-icon/` | `isSupported()`, `getActiveIcon()`, `setActiveIcon(name \| null)`. Knows nothing about which icons exist, so remote configuration can call it later.                                        |
| App layer       | `src/features/app-icon/`             | Catalog, service (`changeAppIcon`), gallery screen. Route `/settings/app-icon`.                                                                                                             |

## Behaviour

- Persistence: the OS keeps the choice (Android: enabled alias in the package manager; iOS: `alternateIconName`). JS mirrors nothing, it re-reads the OS.
- `null` is always the default icon. An unknown name from the OS falls back to default in the UI.
- The Settings row is hidden in builds without the native module (Expo Go, older builds).
- Adding an icon: drop the PNG in the right folder, re-run the generator, add the id to `app-icon-catalog.ts`, `app-icon-thumbs.ts` and the four `appIcon.names` blocks. `app-icon-catalog.test.ts` fails until all agree.

## Known limits

- iOS shows its own "You have changed the icon" notice (cannot be suppressed without private API).
- Android launchers may take a few seconds to redraw; a few kill the app when the alias changes.
- Updating from a build older than 1.4.0 moves the launcher entry to the default alias, so an old home-screen shortcut may need to be re-added on Android.
- The Android themed (monochrome) icon applies to the default icon only; the alternate artwork is full colour.
- The iOS code and the iOS config-plugin output have not been compiled or run on a Mac/iPhone.

## Remote configuration and festival scheduling (Follow Brij)

APPLIED to production 2026-12-23 (remote switching OFF, no schedules): `supabase/migrations/20261224000000_app_icon_remote_config.sql` (rollback in `supabase/rollback/`, tests in `supabase/tests/app_icon_validation.sql`).
Additive only: three tables (`app_icon_catalogue`, `app_icon_settings`, `app_icon_schedules`), one public function and five admin functions. It reuses the live admin system (`admin_users`, `_ag()`, `_audit()`).

- **Resolution (server clock):** remote off -> phone does nothing; else live festival window -> its icon; else pinned `active_icon_id`; else `default_icon_id`; else the built-in icon. Unavailable icons are skipped. Windows end by themselves (no job): the next answer is simply different.
- **IST:** admins enter Indian Standard Time wall-clock values; stored as `timestamptz`. Two published windows can never overlap (exclusion constraint); drafts are ignored; a window is at most 45 days.
- **Security:** phones can only SELECT published rows and call `get_app_icon_config()`. Writes only through the admin functions (`owner` or `content_manager`), each needs a reason and is audited. `viewer`/`analyst`/`support` can read the console view only.
- **Admin use (until a console screen exists)**, as a signed-in admin: `select admin_app_icons();`, `select admin_app_icon_settings_set(true, null, 'divine_bansuri', 'enable');`, `select admin_app_icon_schedule_save(null, 'Holi', 'holi', '2027-03-21 00:00', '2027-03-23 00:00', true, 'Holi 2027');` (pass an existing id to edit dates), `select admin_app_icon_schedule_delete('<id>', 'reason');`, `select admin_app_icon_set_available('holi', false, 'reason');`.
- **App:** Follow card in the gallery (off by default). Fetch only when Follow is on: once at launch, and on return to the foreground at most every 10 minutes. No timers. The last answer is saved for offline use and a saved festival still ends on time. Picking an icon yourself turns Follow off. Unknown icon ids fall back to the default icon. Remote switched off takes back only an icon Follow set.
- **iOS:** every change shows a system notice and only works in the foreground, so an automatic change waits as an "Apply" card until the person taps (turning Follow on counts as a tap). Android applies by itself.
- **Safe before the migration:** a failed call reads as "no configuration" and the app does nothing, so the app can ship first.

## App Icon Studio (admin console)

Admin page `/app-icons` (sidebar: App Management > App Icon Studio), `apps/admin/src/pages/AppIconStudio.tsx` + `components/appicon/`. It uses only the existing App icon functions (`admin_app_icons`, `get_app_icon_config`, `admin_app_icon_settings_set`, `admin_app_icon_set_available`, `admin_app_icon_schedule_save`, `admin_app_icon_schedule_delete`) and the existing audit search; no new migration.

- **Overview:** active icon (what phones get now; while remote switching is off it shows what they _would_ get), default icon (changeable), remote switching toggle, next upcoming festival.
- **Gallery:** the 22 original icons by collection with Set active (pin) / Set default / Schedule / Enable-Disable and Live, Active, Default, Scheduled, Disabled badges.
- **Schedules:** calendar (IST month grid, one strip per festival) and list (Active, Upcoming, Drafts, Expired, each showing the icon restored afterwards). Editor takes IST dates, saves as draft or publishes, and warns about conflicts before the database refuses them.
- **Live preview:** iPhone / Android home-screen mock-up drawn in the browser; it never calls the server.
- **Permissions:** `owner` and `content_manager` can change things; every other role sees the page read-only. Every change opens a confirmation that requires a reason. "Recent changes" reads the audit trail (Super Admin and Support only).
- **Artwork:** `apps/admin/public/app-icons/*.webp` (512 px copies of the app's own icons), made by `tools/sync-admin-app-icons.py`.
- **Shared change:** `Drawer` and `ConfirmDialog` now render on `document.body` so the top bar no longer covers drawer headers.
