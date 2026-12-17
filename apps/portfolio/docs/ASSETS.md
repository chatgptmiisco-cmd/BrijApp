# Assets, claims and what is not available

Written 2026-12-17 from the repository audit. Everything on the site was checked against `docs/DEVELOPMENT_PROGRESS.md`,
`docs/KNOWN_LIMITATIONS.md`, `docs/CONTENT_ASSET_REGISTER.md`, `docs/SEVA_DIRECTORY.md` and the app source.

## 1. Feature status (what the site says, and why)

The site marks each module **Available** or **Rolling out**. "Rolling out" means: built into the app, still being tested and completed.

| Module | Site status | Evidence in the repository |
| --- | --- | --- |
| Meri Braj Yatra | Available | GPS recording, pause/resume, history. Recorded on a physical Android phone (FUNCTIONALITY_TRACKER: YAT-01, 02, 04 DEVICE-verified). No map, no photos, no routes: the site claims none. |
| Mera Sankalp (with Naam Jap) | Available | Implemented, unit-tested; device check outstanding (DEVELOPMENT_PROGRESS, Phase 09). Site claims only a private goal, a 108 tap counter, malas and a calendar. |
| My Seva | Available | Directory of 180 organisations in the database, filters by place and category, contact by call/WhatsApp/email/website. Imported rows are "publicly listed", nothing is marked verified. No payments, bookings, maps or GPS. |
| Brij Shravan | Rolling out | Implemented; stories are read aloud by the phone. Story text is unreviewed; no recorded narration is published. |
| Yatra Passport | Rolling out | Implemented with sample places "for testing, not reviewed". Described on the site as a personal memory, "not proof of darshan" (the app's own wording). |
| Mera Braj Parivar | Rolling out | Implemented with sample groups and events; joining is saved on the phone only (the app's own note). |
| Bhakti Sangrah | Rolling out | Gallery and detail screens built; content is draft and nothing is published (BHAKTI_SANGRAH_IMPORT_REPORT.md). |
| Mera Bhajan | Rolling out | On-device engine built; "NOT RUN" on a real device (DEVELOPMENT_PROGRESS, 2026-12-11). |

## 2. Screens shown in the phones

| Screen | What it is |
| --- | --- |
| Home | **Real screenshot** from the owner's phone (status bar cropped). Source: the owner's two Home screenshots shared in the session; only the first is used, because the second shows the older full-width My Seva and Mera Bhajan rows. |
| Yatra, Parivar, Seva, Shravan, Passport, Naam Jap, Bhakti Sangrah, Mera Bhajan | **Recreations**, drawn in HTML/CSS (`src/components/screens`) from the app's own artwork, colours, headings and wording. They are **not device screenshots.** Seva follows approved design boards 17 and 17b. No emulator or phone was used. |
| Illustrative values | 2.4 km, 41 min, 27 jap count, 3 / 9 places, 33 %, "Morning satsang", "Gaushala · Mathura" and similar are placeholders for layout. They are not statistics. |

To replace a recreation with a real screenshot, follow "Replacing recreated screens" in the README.

## 3. Artwork

All pictures are the painted artwork already bundled in the app (`apps/mobile/assets/illustrations`), copied by `scripts/prep-assets.mjs`
into `public/img`. **There are no photographs.** The brief asked for authentic Braj photography; the repository holds none, and no
licensed photographs were available to this work, so none are used. The "Sacred heritage" section says "Painted artwork, not photographs".

| File(s) in `public/img` | Origin in the app | Rights status |
| --- | --- | --- |
| `hero.webp`, `explore.webp` | Radha-Krishna paintings (hero banner, Explore header) | The registry records the owner-supplied Radha-Krishna painting as **rights unverified; the owner accepted responsibility** (CONTENT_ASSET_REGISTER, 2026-11-27). Confirm before public launch. |
| `landscape`, `govardhan`, `yatra`, `passport`, `parivar`, `shravan`, `story-*`, `place-*`, `tile-*`, `seva-cow`, `stamp-*`, `skyline`, `silhouette`, `floral`, `lotus-*`, `mala`, `flute`, `temple-arch`, `tulsi`, `feather` | Illustration set added to the app in the December artwork rounds | **Provenance is not recorded in the asset register.** Treat as unverified until the owner confirms the source and licence. |
| `app-icon.png` | App icon (Expo template placeholder per the register) | Placeholder: the register says it must be replaced before store submission. |
| Fonts | Cormorant Garamond, Manrope, Lora, Noto Serif Devanagari, Noto Sans Devanagari via `next/font/google` | SIL Open Font License 1.1 |
| `og.jpg` | Cropped from `hero.webp` | Same as the hero |

Several illustrations are small (around 400 px). They are shown at modest sizes with soft crops, and the larger paintings carry the
hero and the vision section. Higher-resolution art would lift the page; the slots are already in place.

Two images are placed against their names: the "Barsana" panel uses `story-radha-kund` (a swing painting), "Radha Kund" uses
`story-mansi-ganga` (a lake pavilion), "Gokul" uses `story-giriraj` (cowherds) and "Mathura" shows a painted stamp, because the
app has no artwork made for those towns. They are decorative, and no caption claims they depict the named place.

## 4. Numbers and claims audit

| On the site | Source |
| --- | --- |
| "Eighty-four kos" | Common name of the Braj parikrama circuit. Not an app statistic. |
| "Govardhan Parikrama: about 21 km (route traced from OpenStreetMap)" | `atlas-public.generated.json`: route length 20.56 km from OSM relation 4745103. Rounded. |
| Place descriptions (Vrindavan, Mathura, Govardhan, Barsana, Nandgaon, Gokul, Radha Kund) | One-line well-known traditions, written for this site. Not from the app's atlas, which is unreviewed. |
| Four languages in the app | `en.ts`, `hi.ts`, `gu.ts`, `hinglish.ts` exist. Hindi and Gujarati copy is awaiting native review (KNOWN_LIMITATIONS). |

No place counts, user counts, downloads or ratings appear, because none are verified. The atlas holds 1,305 public records, but the
file states "nothing here is reviewed by a person or field-verified", so the count is not shown.

## 5. Not available, on purpose

- **Download.** The app is not on Google Play or the App Store. The closing section shows two disabled, labelled "Not yet published"
  buttons and an early-access note. There is no sign-up form, because there is no backend to receive it.
- **Audio.** No audio plays anywhere. The Shravan waveform is decorative and the section says stories are read aloud by the phone's own voice.
  No recorded audio is cleared for publication.
- **Contact details and social links.** None are recorded in the repository, so none are shown.
- **Privacy policy and terms pages.** The app's legal text is blocked on legal review (FUNCTIONALITY_TRACKER AUTH-04), so no page is invented.
  The footer carries the app's own one-line privacy statement instead.
- **Donations and payments.** Not offered by the app, and the Seva section says so.
- **Photography and Three.js.** Not used (no photographs; a 3D scene would add weight without improving the story).

## 6. Before launch

1. Owner confirms the rights to the artwork in section 3 (or replaces it).
2. Replace the recreated screens with real screenshots once a device is available.
3. Add the store links, a contact address, social links and the legal pages when they exist (edit `Download.tsx`, `Footer.tsx`, `content.ts`).
4. Have a native speaker review `content.ts` Hindi, and decide on Gujarati and Hinglish pages.
5. Set `NEXT_PUBLIC_SITE_URL` and add a sitemap.
