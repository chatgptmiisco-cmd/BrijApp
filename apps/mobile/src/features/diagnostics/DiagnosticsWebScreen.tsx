import Constants from 'expo-constants';
import { Platform, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { getEnv } from '@/core/config/env';
import { AudioTestTone } from '@/features/shravan/AudioTestTone';
import { Panel } from '@/web/ui/Panel';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebTable } from '@/web/ui/WebTable';
import { useFoundationChecks, type CheckState } from './useFoundationChecks';

/** Web presentation of the internal diagnostics (development and staging only; English by design). Same checks as the phone screen. */
export function DiagnosticsWebScreen() {
  const env = getEnv();
  const checks = useFoundationChecks();
  const rows: { key: string; label: string; state: CheckState }[] = [
    { key: 'db', label: 'Local database (SQLite migrations)', state: checks.database },
    { key: 'secure', label: 'Secure credential storage', state: checks.secureStore },
  ];
  const build: { key: string; label: string; value: string }[] = [
    { key: 'env', label: 'Environment', value: env.appEnv },
    { key: 'version', label: 'Version', value: String(Constants.expoConfig?.version ?? '?') },
    { key: 'platform', label: 'Platform', value: `${Platform.OS} ${String(Platform.Version)}` },
    { key: 'supabase', label: 'Supabase', value: env.supabaseUrl ? 'configured' : 'not configured' },
  ];
  return (
    <WebPage maxWidth={1040}>
      <WebPageHead kicker="Developer tool" title="Diagnostics" lead="Confirms that configuration, local storage and credential storage work in this build." />
      <View style={styles.cols}>
        <View style={styles.col}>
          <AppText variant="subtitle" weight="semibold">Build</AppText>
          <WebTable
            rows={build}
            rowKey={(r) => r.key}
            columns={[
              { key: 'l', header: 'Item', render: (r) => <AppText weight="semibold">{r.label}</AppText> },
              { key: 'v', header: 'Value', render: (r) => <AppText variant="small" color="textSecondary">{r.value}</AppText> },
            ]}
          />
        </View>
        <View style={styles.col}>
          <AppText variant="subtitle" weight="semibold">Checks</AppText>
          <WebTable
            rows={rows}
            rowKey={(r) => r.key}
            columns={[
              { key: 'l', header: 'Check', flex: 2, render: (r) => <AppText weight="semibold">{r.label}</AppText> },
              {
                key: 's',
                header: 'Result',
                flex: 2,
                render: (r) => (
                  <View>
                    <AppText weight="semibold" color={r.state.status === 'fail' ? 'error' : 'primary'}>{r.state.status === 'pass' ? 'PASS' : r.state.status === 'fail' ? 'FAIL' : 'Running'}</AppText>
                    {r.state.status !== 'running' ? <AppText variant="small" color="textSecondary">{r.state.detail}</AppText> : null}
                  </View>
                ),
              },
            ]}
          />
        </View>
      </View>
      <Panel padding={20} style={styles.tone}>
        <AudioTestTone />
      </Panel>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  col: { flexBasis: 420, flexGrow: 1, minWidth: 0, gap: 12 },
  tone: { alignSelf: 'stretch' },
});
