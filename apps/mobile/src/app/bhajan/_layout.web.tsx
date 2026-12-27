import { Redirect, Stack } from 'expo-router';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';

/**
 * Mera Bhajan needs the phone's recorder and the on-device engine, so the browser build does not offer it in production.
 * Development and staging builds keep it reachable for testing. A direct link in production returns to Home.
 * (Web only: the native layout beside this file is untouched.)
 */
export default function BhajanLayoutWeb() {
  if (!previewFeaturesEnabled()) return <Redirect href="/home" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
