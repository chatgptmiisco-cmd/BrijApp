# WhatsApp one-time-code setup (Supabase Auth + Meta WhatsApp Cloud API)

Brij sends sign-in codes on WhatsApp through the same sender and template as Kundali AI. Accounts and
sessions stay in Brij's own Supabase project. Supabase creates and checks the code; the function in
`supabase/functions/send-whatsapp-otp` only delivers it. Status: NOT deployed, NOT tested.

## 1. Get the four WhatsApp values (from Kundali AI's live deployment)
The values are NOT in the project folder. Copy them from where Kundali AI runs (its Render service
environment variables, or Meta Business Manager):
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_OTP_TEMPLATE_NAME`
- `WHATSAPP_OTP_TEMPLATE_LANGUAGE`
Never paste them into the repo, chat or `.env`; they go only into Supabase secrets (step 3).

## 2. Deploy the function (Supabase CLI, run in the repo root)
```
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase functions deploy send-whatsapp-otp --no-verify-jwt
```

## 3. Dashboard: enable phone sign-in and the hook
1. Authentication -> Sign In / Providers -> Phone: enable it. Under SMS provider choose any
   placeholder (the hook replaces sending); OTP length 6, expiry 300 s.
2. Authentication -> Hooks -> Send SMS: choose "HTTPS", enter the function URL
   `https://<project-ref>.supabase.co/functions/v1/send-whatsapp-otp`, and click Generate secret.
   Copy the secret (`v1,whsec_...`).

## 4. Set the secrets (values typed on your machine; they are not echoed back)
```
npx supabase secrets set SEND_SMS_HOOK_SECRET="v1,whsec_..." WHATSAPP_ACCESS_TOKEN="..." WHATSAPP_PHONE_NUMBER_ID="..." WHATSAPP_OTP_TEMPLATE_NAME="..." WHATSAPP_OTP_TEMPLATE_LANGUAGE="..."
```

## 5. Try it
Restart Expo (`npx expo start -c`), sign up with a WhatsApp number. If no message arrives, open
Supabase -> Edge Functions -> send-whatsapp-otp -> Logs: it logs only the HTTP status from Meta, never
the number or code. A 401 means the hook secret differs; a 502 means Meta refused (wrong token,
template name/language, or the number is not allowed to receive template messages).
