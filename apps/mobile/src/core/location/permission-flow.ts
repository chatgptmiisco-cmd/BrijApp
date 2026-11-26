/**
 * Location-permission decision logic (spec §7.2). Pure: the UI asks the OS and feeds the answers
 * here; this returns the single next step. Foreground and background are asked in SEPARATE,
 * contextual steps, and denial of any of them degrades honestly instead of blocking everything.
 */

export type Grant = 'granted' | 'denied' | 'undetermined';

export interface PermissionSnapshot {
  /** Device location services (GPS/network provider) switched on. */
  readonly servicesEnabled: boolean;
  readonly foreground: Grant;
  /** False once the OS will no longer show the foreground prompt (user chose "don't ask again"). */
  readonly foregroundCanAskAgain: boolean;
  readonly background: Grant;
  /** User allowed only approximate location. */
  readonly approximateOnly: boolean;
}

export type PermissionStep =
  /** Ask the user to switch on device location, then re-check. */
  | { readonly kind: 'enable-services' }
  /** Explain, then show the foreground prompt. */
  | { readonly kind: 'request-foreground' }
  /** Cannot record with GPS: offer manual entry; point to system settings if the prompt is spent. */
  | { readonly kind: 'foreground-blocked'; readonly canOpenSettings: boolean }
  /** Approximate-only: GPS distance would be unreliable; warn, offer precise or a manual journey. */
  | { readonly kind: 'approximate-warning' }
  /** Explain locked-screen recording separately, then show the background prompt. */
  | { readonly kind: 'request-background' }
  /** Everything needed for locked-screen recording is granted. */
  | { readonly kind: 'ready'; readonly mode: 'background' }
  /** Background declined: record only while the app is open, with a clear interruption warning. */
  | { readonly kind: 'ready'; readonly mode: 'foreground-only' };

export function decideNextStep(
  s: PermissionSnapshot,
  choices: { backgroundDeclined: boolean; approximateAccepted: boolean },
): PermissionStep {
  if (!s.servicesEnabled) return { kind: 'enable-services' };

  if (s.foreground !== 'granted') {
    if (s.foreground === 'denied' && !s.foregroundCanAskAgain) {
      return { kind: 'foreground-blocked', canOpenSettings: true };
    }
    return s.foreground === 'denied'
      ? { kind: 'foreground-blocked', canOpenSettings: false }
      : { kind: 'request-foreground' };
  }

  if (s.approximateOnly && !choices.approximateAccepted) return { kind: 'approximate-warning' };

  if (s.background === 'granted') return { kind: 'ready', mode: 'background' };
  if (s.background === 'undetermined' && !choices.backgroundDeclined)
    return { kind: 'request-background' };
  return { kind: 'ready', mode: 'foreground-only' };
}
