/**
 * What the Mera Bhajan studio can do for THIS person right now. Recording, playback, drafts and the library run on
 * the phone. Making a song needs the studio backend, and each of the two modes is switched on independently by the
 * owner on the server (kill switches), by the build (preview builds only until real tests succeed), and per account
 * (an allowlist while the studio is being validated). Every answer fails closed.
 */
import { useEffect, useState } from 'react';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { useIdentityStore } from '@/stores/identity-store';
import { useServerFlagsStore } from '@/stores/server-flags-store';
import { bhajanCloud, localEngine } from './bhajan-runtime';
import { modeAvailability, type Availability, type GenMode } from './bhajan-jobs';

export interface StudioAvailability {
  readonly own_voice: Availability;
  readonly ai_voice: Availability;
}

/** Only an engine that really follows the original tune may offer "keep my tune"; none is proven yet. */
export const KEEP_TUNE_AVAILABLE = false;

export function useStudioAvailability(): StudioAvailability {
  const flags = useServerFlagsStore((s) => s.flags);
  const kind = useIdentityStore((s) => s.kind);
  const signedIn = kind === 'account';
  const [asked, setAllowed] = useState<boolean | undefined>(undefined);
  const anyOn = flags?.['bhajan.mode_a'] === true || flags?.['bhajan.mode_b'] === true;
  const askServer = signedIn && anyOn;
  const allowed = askServer ? asked : undefined;

  useEffect(() => {
    if (!askServer) return undefined;
    let live = true;
    void bhajanCloud.isAllowed().then((v) => {
      if (live) setAllowed(v);
    });
    return () => {
      live = false;
    };
  }, [askServer]);

  const buildAllows = previewFeaturesEnabled();
  const of = (mode: GenMode) => modeAvailability({ mode, flags, signedIn, allowed, buildAllows });
  // "My own voice" is made on the phone: no server flag, account, allowlist, quota or network is involved. It is offered
  // whenever the engine is in this build; an older build says it needs an update (never a cloud fallback).
  return { own_voice: localEngine.available() ? 'available' : 'off', ai_voice: of('ai_voice') };
}
