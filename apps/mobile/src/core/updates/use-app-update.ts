import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { shouldCheck, type UpdateOutcome } from './update-logic';
import { checkAndFetchUpdate } from './update-service';

const MIN_GAP_MS = 10 * 60 * 1000;
export type UpdateState = 'idle' | 'checking' | UpdateOutcome;

/**
 * Looks for an update when the app opens and each time it comes back to the front (at most once every ten minutes), and tells whether
 * a downloaded update is waiting for a restart. `check` runs one on demand (the About screen button).
 */
export function useAppUpdate() {
  const [state, setState] = useState<UpdateState>('idle');
  const last = useRef<number | null>(null);
  const busy = useRef(false);

  const check = useCallback(async (force = false) => {
    if (busy.current || (!force && !shouldCheck(last.current, Date.now(), MIN_GAP_MS))) return;
    busy.current = true;
    last.current = Date.now();
    setState((s) => (s === 'ready' ? s : 'checking'));
    const outcome = await checkAndFetchUpdate();
    busy.current = false;
    setState((s) => (s === 'ready' ? s : outcome));
  }, []);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });
    return () => sub.remove();
  }, [check]);

  return { state, check };
}
