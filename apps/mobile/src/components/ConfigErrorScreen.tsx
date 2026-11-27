import { ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Shown instead of the app when client configuration is invalid (missing/unknown environment,
 * missing Supabase config in staging/production, or a privileged key in the client environment).
 * It lists the problems only; it never prints configuration values.
 */
export function ConfigErrorScreen({ issues }: { issues: readonly string[] }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: insets.top + 32,
        paddingHorizontal: 20,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        Configuration error
      </Text>
      <Text style={styles.body}>
        This build was created with invalid settings and cannot start. Ask the developer to fix the
        following, then rebuild:
      </Text>
      {issues.map((issue) => (
        <Text key={issue} style={styles.issue}>
          • {issue}
        </Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FBF7EE' },
  title: { fontSize: 26, fontWeight: '700', color: '#8D303D', marginBottom: 12 },
  body: { fontSize: 16, color: '#302520', marginBottom: 16 },
  issue: {
    fontSize: 15,
    color: '#302520',
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F3EAD8',
    overflow: 'hidden',
  },
});
