import { Redirect } from 'expo-router';
import { getEnv } from '@/core/config/env';
import { DiagnosticsWebScreen } from '@/features/diagnostics/DiagnosticsWebScreen';

/** Development and staging only: production redirects away even if the URL is opened directly (same gate as the native route). */
export default function Diagnostics() {
  if (getEnv().appEnv === 'production') return <Redirect href="/home" />;
  return <DiagnosticsWebScreen />;
}
