import { randomUUID } from 'expo-crypto';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { pushPrefs } from '@/core/push/push-prefs';
import { getSupabase } from '@/core/sync/supabase-client';
import { useIdentityStore } from '@/stores/identity-store';
import { isInstallId } from './heartbeat-logic';
import { createHeartbeat } from './heartbeat-service';

export const INSTALL_ID_KEY = 'mb.device.install-id';
export const INSTALL_ID_OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const appEnv = (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv;

export async function existingInstallId(): Promise<string | null> {
  try {
    const id = await SecureStore.getItemAsync(INSTALL_ID_KEY, INSTALL_ID_OPTIONS);
    return isInstallId(id) ? id : null;
  } catch {
    return null;
  }
}

/** The real heartbeat: random id in the phone's secure store, sent to Supabase (anonymous call, no account involved). */
export const heartbeat = createHeartbeat({
  now: () => Date.now(),
  existingInstallId,
  installId: async () => {
    const found = await existingInstallId();
    if (found) return found;
    const fresh = randomUUID();
    await SecureStore.setItemAsync(INSTALL_ID_KEY, fresh, INSTALL_ID_OPTIONS);
    return fresh;
  },
  clearInstallId: async () => {
    try {
      await SecureStore.deleteItemAsync(INSTALL_ID_KEY, INSTALL_ID_OPTIONS);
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
