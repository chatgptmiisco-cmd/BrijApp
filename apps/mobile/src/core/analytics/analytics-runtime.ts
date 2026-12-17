import { randomUUID } from 'expo-crypto';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { existingInstallId, INSTALL_ID_KEY, INSTALL_ID_OPTIONS } from '@/core/heartbeat/heartbeat-runtime';
import { getSupabase } from '@/core/sync/supabase-client';
import { useConsentStore } from '@/stores/consent-store';
import { createAnalytics } from './analytics-service';

const appEnv = (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv;

/** The real feature analytics: queued on the phone, sent in batches to Supabase, only while "Anonymous usage statistics" is on. */
export const analytics = createAnalytics({
  now: () => Date.now(),
  uuid: () => randomUUID(),
  consented: () => useConsentStore.getState().state.analytics,
  installId: async () => {
    const found = await existingInstallId();
    if (found) return found;
    const fresh = randomUUID();
    await SecureStore.setItemAsync(INSTALL_ID_KEY, fresh, INSTALL_ID_OPTIONS);
    return fresh;
  },
  existingInstallId,
  platform: () => (Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other'),
  appEnv: () => (appEnv === 'staging' || appEnv === 'production' ? appEnv : 'dev'),
  appVersion: () => Constants.expoConfig?.version ?? '0',
  send: async (b) => {
    const client = getSupabase();
    if (!client) return false;
    const { error } = await client.rpc('track_events', {
      p_install_id: b.installId,
      p_session_id: b.sessionId,
      p_platform: b.platform,
      p_app_version: b.appVersion,
      p_app_env: b.appEnv,
      p_events: b.events,
    });
    return !error;
  },
  forget: async (installId) => {
    const client = getSupabase();
    if (!client) return false;
    const { error } = await client.rpc('forget_app_events', { p_install_id: installId });
    return !error;
  },
});

/** Records a feature event (no-op unless the person turned on Anonymous usage statistics). Never throws. */
export const track = analytics.track;
