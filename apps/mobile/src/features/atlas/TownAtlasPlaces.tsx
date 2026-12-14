import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { atlasBaseUrl } from './atlas-data';
import { useAtlasMeta, usePagedPlaces } from './atlas-hooks';
import { PlaceCard } from './PlaceCard';
import { str } from './strings';

const PAGE = 6;

/** The famous places of ONE town (server-side filter), six at a time. Renders nothing when the town has none or the service is not set. */
export function TownAtlasPlaces({ townId, title }: { townId: string; title: string }) {
  if (atlasBaseUrl() === null) return null;
  return <Inner townId={townId} title={title} />;
}

function Inner({ townId, title }: { townId: string; title: string }) {
  const { colors, language } = useTheme();
  const router = useRouter();
  const { meta } = useAtlasMeta();
  const has = meta?.towns?.some((t) => t.id === townId) ?? false;
  const list = usePagedPlaces({ town: townId }, PAGE, has);
  if (!has) return null;
  return (
    <View style={styles.wrap}>
      <AppText variant="subtitle" display accessibilityRole="header">{title}</AppText>
      {list.status === 'loading' ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
      {list.status === 'error' ? (
        <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={list.retry}>{str('loadFailed', language)} {str('retry', language)}</AppText>
      ) : null}
      {list.items.map((p) => (
        <PlaceCard key={p.id} item={p} group={meta?.groups.find((g) => g.id === p.g)} onPress={() => router.push({ pathname: '/settings/atlas', params: { id: p.id } } as never)} />
      ))}
      {list.loadingMore ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
      {list.hasMore && !list.loadingMore ? (
        <PressableScale onPress={list.loadMore} accessibilityRole="button" accessibilityLabel={str('morePlaces', language)} style={[styles.more, { borderColor: colors.primary }]}>
          <AppText variant="small" weight="semibold" color="primary">{str('morePlaces', language)} ({list.items.length}/{list.total})</AppText>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  spinner: { marginVertical: spacing.md },
  more: { alignSelf: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, minHeight: 44, justifyContent: 'center' },
});
