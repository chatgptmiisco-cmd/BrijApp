import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/**
 * Connectivity as the OS reports it. `isOffline` is true only when NetInfo is confident there is no
 * connection; "unknown" is treated as online so the banner never cries wolf. Offline-first features
 * never depend on this value to function; it only informs the UI (banner, retry hints).
 */
export function useNetworkStatus(): { isOffline: boolean } {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setIsOffline(state.isConnected === false || state.isInternetReachable === false);
    });
  }, []);

  return { isOffline };
}
