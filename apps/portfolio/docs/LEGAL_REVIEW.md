# Legal pages: sources and owner decisions

Pages: `/privacy/`, `/terms/`, `/child-safety/`, `/delete-account/` and the same under `/hi/`.
Text lives in `src/lib/legal.ts`. Drafted from what the app does today. **Not legal advice; not lawyer-reviewed; Hindi not native-reviewed.**

## Owner must supply or confirm before the store listing
1. **Contact email.** Set `NEXT_PUBLIC_CONTACT_EMAIL` at build time. Until then each page says the address will be published. The deletion and child-safety pages depend on it (Google Play needs a working web deletion URL and a child-safety contact).
2. **Legal entity name and address.** The pages say only "Mera Brij". Add the operator (the NGO's legal identity is still unverified in the spec).
3. **Account deletion.** The app has no in-app account or cloud-data deletion (docs/KNOWN_LIMITATIONS.md). The page therefore promises deletion **by emailed request** after checking the number's owner. Only publish it if someone will do this, and decide a response time (none is stated).
4. **Retention.** No retention period exists for `app_installs` (APP_HEARTBEAT.md). The policy says activity signals are not linked to an account and gives no number.
5. **Cloud save without consent.** The policy states that journeys and route points are saved to the account with no separate switch (owner decision 2026-12-08). Legal review of this is the owner's responsibility.
6. **Providers list** (Supabase, WhatsApp/Meta, Expo push) is from the repo. Add any other service the production build uses (for example place search or the AI music provider).
7. **Governing law** is stated as "laws of India"; add a court/jurisdiction clause if wanted.
8. **Child safety.** Statements "no public posting, chat or direct messaging" are true of the current app (Parivar/Seva are previews that notify nobody). Re-check before adding any community feature. Reporting links: cybercrime.gov.in, Childline 1098, police 112.
9. Date "17 December 2026" is hard-coded in `UPDATED`.

## Source of each claim
Local data and delete/export labels: `PrivacyScreen.tsx`, `core/privacy/local-data.ts`. Cloud save: KNOWN_LIMITATIONS "Cloud save". Activity signal: APP_HEARTBEAT.md. Location: KNOWN_LIMITATIONS presence section. WhatsApp-only OTP: `auth.otpWhatsapp`. Adults only, no ad SDKs: PRODUCT_SPEC. Bhajan upload: `bhajan` consent strings.
