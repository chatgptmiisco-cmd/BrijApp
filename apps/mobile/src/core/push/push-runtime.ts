import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { optionalModules } from '@/core/native/optional-modules';
import { cloudClientFor } from '@/core/sync/cloud-sync';
import { createPushApi, type NotificationsLike } from './push-service';
import { pushPrefs } from './push-prefs';

const appEnv = (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv;

/** The real push service: this phone's notifications module, Expo project, and the signed-in Supabase client. */
export const pushService = createPushApi({
  notifications: () => optionalModules.notifications() as unknown as NotificationsLike | null,
  projectId: () => (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId,
  isRealDevice: () => Device.isDevice,
  platform: () => (Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other'),
  appEnv: () => (appEnv === 'staging' || appEnv === 'production' ? appEnv : 'dev'),
  clientFor: (ownerId) => cloudClientFor(ownerId),
  prefs: pushPrefs,
});
