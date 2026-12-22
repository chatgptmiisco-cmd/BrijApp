// Supabase Auth "Send SMS" hook that delivers the one-time code on WhatsApp (Meta WhatsApp Cloud API).
// Supabase generates, stores and checks the code; this function only delivers it. Nothing is stored here
// and the code is never logged.
//
// Secrets (set with `supabase secrets set`, never committed):
//   SEND_SMS_HOOK_SECRET          the hook secret shown by Supabase ("v1,whsec_...")
//   WHATSAPP_ACCESS_TOKEN         Meta permanent access token
//   WHATSAPP_PHONE_NUMBER_ID      Meta phone number id of the sending WhatsApp number
//   WHATSAPP_OTP_TEMPLATE_NAME    an APPROVED authentication/utility template (one body variable and, for
//                                 authentication templates, a copy-code button), approved under the same
//                                 WhatsApp Business Account that owns the phone number id
//   WHATSAPP_OTP_TEMPLATE_LANGUAGE e.g. en
// Deploy with verify_jwt disabled: Supabase Auth calls it with a signed webhook, not a user JWT
// (see supabase/config.toml note in docs/KNOWN_LIMITATIONS.md).

const GRAPH_VERSION = 'v21.0';

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function bytesToB64(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

/** Standard Webhooks check: HMAC-SHA256 over `${id}.${timestamp}.${body}`, 5-minute tolerance. */
async function signatureIsValid(req: Request, body: string, secret: string): Promise<boolean> {
  const id = req.headers.get('webhook-id');
  const timestamp = req.headers.get('webhook-timestamp');
  const header = req.headers.get('webhook-signature');
  if (!id || !timestamp || !header) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const raw = secret.replace(/^v1,whsec_/, '').replace(/^whsec_/, '');
  const key = await crypto.subtle.importKey('raw', b64ToBytes(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = bytesToB64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
  return header.split(' ').some((part) => {
    const [, sig] = part.split(',');
    if (!sig || sig.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < sig.length; i += 1) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

function fail(httpCode: number, message: string): Response {
  return new Response(JSON.stringify({ error: { http_code: httpCode, message } }), {
    status: httpCode,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return fail(405, 'Method not allowed');
  const secret = Deno.env.get('SEND_SMS_HOOK_SECRET');
  const token = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const template = Deno.env.get('WHATSAPP_OTP_TEMPLATE_NAME');
  const language = Deno.env.get('WHATSAPP_OTP_TEMPLATE_LANGUAGE') ?? 'en';
  if (!secret || !token || !phoneNumberId || !template) return fail(500, 'WhatsApp delivery is not configured');

  const body = await req.text();
  if (!(await signatureIsValid(req, body, secret))) return fail(401, 'Invalid signature');

  let phone = '';
  let otp = '';
  try {
    const payload = JSON.parse(body) as { user?: { phone?: string }; sms?: { otp?: string } };
    phone = String(payload.user?.phone ?? '').replace(/\D/g, '');
    otp = String(payload.sms?.otp ?? '');
  } catch {
    return fail(400, 'Bad request');
  }
  if (phone.length < 8 || !/^\d{4,8}$/.test(otp)) return fail(400, 'Bad request');

  const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone,
      type: 'template',
      template: {
        name: template,
        language: { code: language },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: otp }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] },
        ],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (!response || !response.ok) {
    // Log only the status, never the phone number or the code.
    console.error('WhatsApp send failed', response?.status ?? 'network');
    return fail(502, 'Could not send the code');
  }
  return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
});
