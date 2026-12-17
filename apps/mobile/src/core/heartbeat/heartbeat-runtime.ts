import { randomUUID } from 'expo-crypto';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { pushPrefs } from '@/core/push/push-prefs';
import { getSupabase } from '@/core/sync/supabase-client';
import { useIdentityStore } from '@/stores/identity-store';
import { isInstallId } from './heartbeat-logic';
import { createHeartbeat } from './heartbeat-service';

const KEY = 'mb.device.install-id';
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const appEnv = (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv;

async function existing(): Promise<string | null> {
  try {
    const id = await SecureStore.getItemAsync(KEY, OPTIONS);
    return isInstallId(id) ? id : null;
  } catch {
    return null;
  }
}

/** The real heartbeat: random id in the phone's secure store, sent to Supabase (anonymous call, no account involved). */
export const heartbeat = createHeartbeat({
  now: () => Date.now(),
  existingInstallId: existing,
  installId: async () => {
    const found = await existing();
    if (found) return found;
    const fresh = randomUUID();
    await SecureStore.setItemAsync(KEY, fresh, OPTIONS);
    return fresh;
  },
  clearInstallId: async () => {
    try {
      await SecureStore.deleteItemAsync(KEY, OPTIONS);
    } catch {
      /* a stale id is harmless: it is forgotten on the server */
    }
  },
  platform: () => (Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other'),
  appEnv: () => (appEnv === 'staging' || appEnv === 'production' ? appEnv : 'dev'),
  appVersion: () => Constants.expoConfig?.version ?? '0',
  osVersion: () => Platform.Version,
  pushToken: async () => {
    const owner = useIdentityStore.getState().ownerId;
    if (!owner || !(await pushPrefs.isEnabled(owner))) return null;
    return pushPrefs.getToken(owner);
  },
  send: async (payload) => {
    const client = getSupabase();
    if (!client) return false;
    const { error } = await client.rpc('app_heartbeat', { ...payload });
    return !error;
  },
  forget: async (installId) => {
    const client = getSupabase();
    if (!client) return false;
    const { error } = await client.rpc('forget_app_install', { p_install_id: installId });
    return !error;
  },
});
