import type { GoogleConfig, GoogleSdkLike } from './google-api';

/**
 * Browser Google sign-in with Google Identity Services (the same Google "Web client" ID the phones use). Google's own account chooser
 * returns an ID token, which `google-api.ts` exchanges for a Supabase session exactly as on a phone; Brij never sees a Google password.
 * Needs the site's address in that client's "Authorized JavaScript origins" (Google Cloud Console) or Google refuses the request.
 */
export function getGoogleConfig(): GoogleConfig | undefined {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  return webClientId ? { webClientId } : undefined;
}

interface GisCredential {
  credential?: string;
}
interface GisMoment {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
  getNotDisplayedReason(): string;
}
interface Gis {
  accounts: {
    id: {
      initialize(o: { client_id: string; callback: (r: GisCredential) => void; auto_select?: boolean; cancel_on_tap_outside?: boolean; use_fedcm_for_prompt?: boolean }): void;
      prompt(cb?: (m: GisMoment) => void): void;
      cancel(): void;
      disableAutoSelect(): void;
    };
  };
}

const SCRIPT = 'https://accounts.google.com/gsi/client';
let loading: Promise<Gis> | null = null;

function loadGis(): Promise<Gis> {
  const w = window as unknown as { google?: Gis };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  loading ??= new Promise<Gis>((resolve, reject) => {
    const el = document.createElement('script');
    el.src = SCRIPT;
    el.async = true;
    el.onload = () => (w.google?.accounts?.id ? resolve(w.google) : reject(new Error('Google sign-in did not load')));
    el.onerror = () => {
      loading = null;
      reject(new Error('network: could not reach Google'));
    };
    document.head.appendChild(el);
  });
  return loading;
}

/** The payload of a Google ID token is public; only name and email are read from it for display, never trusted for access. */
function claims(idToken: string): { name: string | null; email: string } {
  try {
    const part = idToken.split('.')[1] ?? '';
    const json = decodeURIComponent(
      atob(part.replace(/-/g, '+').replace(/_/g, '/')).split('').map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''),
    );
    const o = JSON.parse(json) as { name?: string; email?: string };
    return { name: o.name ?? null, email: o.email ?? '' };
  } catch {
    return { name: null, email: '' };
  }
}

let sdk: GoogleSdkLike | undefined;

export function getGoogleSdk(): GoogleSdkLike | undefined {
  if (typeof window === 'undefined') return undefined;
  let clientId = '';
  sdk ??= {
    configure: (o) => {
      clientId = o.webClientId;
    },
    hasPlayServices: async () => true,
    signIn: async () => {
      const gis = await loadGis();
      return new Promise((resolve, reject) => {
        let settled = false;
        const done = (v: Awaited<ReturnType<GoogleSdkLike['signIn']>>) => {
          if (!settled) {
            settled = true;
            resolve(v);
          }
        };
        gis.accounts.id.initialize({
          client_id: clientId,
          use_fedcm_for_prompt: true,
          cancel_on_tap_outside: true,
          callback: (r) => {
            if (!r.credential) return done({ type: 'cancelled', data: null });
            const c = claims(r.credential);
            done({ type: 'success', data: { idToken: r.credential, user: c } });
          },
        });
        gis.accounts.id.prompt((m) => {
          if (m.isNotDisplayed()) {
            // Typically: Google is cooling down after the prompt was dismissed a few times, or third-party sign-in is blocked.
            if (!settled) {
              settled = true;
              reject(Object.assign(new Error(m.getNotDisplayedReason()), { code: 'NOT_DISPLAYED' }));
            }
          } else if (m.isSkippedMoment() || m.isDismissedMoment()) {
            done({ type: 'cancelled', data: null });
          }
        });
      });
    },
    signOut: async () => {
      try {
        (await loadGis()).accounts.id.disableAutoSelect();
      } catch {
        // offline: nothing to forget
      }
    },
  };
  return sdk;
}
