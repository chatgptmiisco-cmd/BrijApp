import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { getSupabase } from '@/core/sync/supabase-client';
import { createLogger } from '@/core/telemetry/logger';
import { appIconSupported, changeAppIcon, readActiveAppIcon } from './app-icon-service';
import { createFollowController, type FollowView } from './follow-controller';
import { FOLLOW_STATE_KEY, parseFollowState, serialiseFollowState } from './follow-state';
import { parseRemoteIconConfig } from './remote-icon-config';

const log = createLogger('app-icon-follow');

/** The real "Follow Brij" controller: state in the phone's secure store, answer from Supabase (public RPC, no account involved). */
export const iconFollow = createFollowController({
  loadState: async () => parseFollowState(await SecureStore.getItemAsync(FOLLOW_STATE_KEY)),
  saveState: (state) => SecureStore.setItemAsync(FOLLOW_STATE_KEY, serialiseFollowState(state)),
  fetchConfig: async () => {
    const client = getSupabase();
    if (!client) return null;
    try {
      const { data, error } = await client.rpc('get_app_icon_config');
      if (error) {
        log.info('icon configuration unavailable', { code: error.code });
        return null;
      }
      return parseRemoteIconConfig(data);
    } catch {
      return null; // offline
    }
  },
  supported: appIconSupported,
  readCurrent: readActiveAppIcon,
  changeIcon: async (id) => (await changeAppIcon(id)).ok,
  platform: () => (Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other'),
  now: () => Date.now(),
});

export function useIconFollow(): FollowView {
  return useSyncExternalStore(iconFollow.subscribe, iconFollow.getView, iconFollow.getView);
}
