import { Redirect } from 'expo-router';
import { getEnv } from '@/core/config/env';
import { DiagnosticsScreen } from '@/features/diagnostics/DiagnosticsScreen';

/** Development builds only: production redirects away even if the URL is opened directly. */
export default function Diagnostics() {
  if (getEnv().appEnv === 'production') return <Redirect href="/home" />;
  return <DiagnosticsScreen />;
}
