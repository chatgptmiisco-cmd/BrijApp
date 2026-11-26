import Constants from 'expo-constants';
import { Platform, View, StyleSheet } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SpiritualCard } from '@/components/Cards';
import { getEnv } from '@/core/config/env';
import { useFoundationChecks, type CheckState } from './useFoundationChecks';

function CheckRow({ label, state }: { label: string; state: CheckState }) {
  const mark =
    state.status === 'pass' ? '✓ PASS' : state.status === 'fail' ? '✗ FAIL' : '… running';
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${mark}`}>
      <AppText weight="semibold">{label}</AppText>
      <AppText weight="semibold" color={state.status === 'fail' ? 'error' : 'primary'}>
        {mark}
      </AppText>
      {state.status !== 'running' ? (
        <AppText variant="small" color="textSecondary">
          {state.detail}
        </AppText>
      ) : null}
    </View>
  );
}

/**
 * INTERNAL development diagnostics (hidden from production builds by the Profile screen): confirms
 * on a real device that config, SQLite migrations and SecureStore work. English only by design.
 */
export function DiagnosticsScreen() {
  const env = getEnv();
  const checks = useFoundationChecks();
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title="Diagnostics" back />
      <SpiritualCard>
        <AppText weight="semibold">Build</AppText>
        <AppText variant="small" color="textSecondary">
          env: {env.appEnv} · v{Constants.expoConfig?.version ?? '?'} · {Platform.OS}{' '}
          {String(Platform.Version)}
        </AppText>
        <AppText variant="small" color="textSecondary">
          supabase: {env.supabaseUrl ? 'configured' : 'not configured (Phase 04)'}
        </AppText>
      </SpiritualCard>
      <View style={styles.gap} />
      <SpiritualCard>
        <CheckRow label="Local database (SQLite migrations)" state={checks.database} />
        <View style={styles.gap} />
        <CheckRow label="Secure credential storage" state={checks.secureStore} />
      </SpiritualCard>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4 },
  gap: { height: spacing.md },
});
