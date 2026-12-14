import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { atlasBaseUrl } from './atlas-data';
import { useAtlasMeta, useDebounced, usePagedPlaces } from './atlas-hooks';
import { PlaceCard } from './PlaceCard';
import { townById, townName } from '@/core/presence/braj-towns';
import { str } from './strings';

const PAGE = 8;

/**
 * Famous places of Braj inside Explore: pick a town and see only that town's places, most famous first.
 * Nothing is preloaded: the town list is one small request, the first page of places loads when the section opens, and
 * further pages load only when "Show more places" is pressed. Typing in the Explore search queries the service (debounced).
 */
export function ExploreAtlas({ query }: { query: string }) {
  const configured = atlasBaseUrl() !== null;
  if (!configured) return null;
  return <Section query={query} />;
}

function Section({ query }: { query: string }) {
  const { colors, language } = useTheme();
  const router = useRouter();
  const { meta } = useAtlasMeta();
  const [town, setTown] = useState<string | null>(null);
  const q = useDebounced(query.trim(), 350);
  const searching = q.length >= 2;
  const filter = useMemo(() => ({ q: searching ? q : '', town: searching ? null : town }), [q, searching, town]);
  const list = usePagedPlaces(filter, PAGE, true);
  const go = (params: Record<string, string>) => router.push({ pathname: '/settings/atlas', params } as never);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <AppText variant="subtitle" weight="semibold" accessibilityRole="header">{searching ? str('title', language) : str('sacredPlaces', language)}</AppText>
        <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={() => go(searching ? { q } : {})}>{str('seeAll', language)}</AppText>
      </View>

      {!searching && meta?.towns?.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {meta.towns.map((t) => {
            const on = town === t.id;
            const bt = townById(t.id);
            const label = bt ? townName(bt, language) : t.id;
            return (
              <PressableScale
                key={t.id}
                onPress={() => setTown(on ? null : t.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${label}, ${t.total}`}
                style={[styles.chip, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.separator }]}
              >
                <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.text }}>{label} · {t.total}</AppText>
              </PressableScale>
            );
          })}
        </ScrollView>
      ) : null}

      {list.status === 'loading' ? <ActivityIndicator color={colors.primary} style={styles.spinner} /> : null}
      {list.status === 'error' ? (
        <AppText variant="small" color="primary" weight="semibold" accessibilityRole="button" onPress={list.retry}>{str('loadFailed', language)} {str('retry', language)}</AppText>
      ) : null}
      {list.status === 'ok' && list.items.length === 0 ? <AppText variant="small" color="textSecondary">{str('noMatch', language)}</AppText> : null}

      {list.items.map((p) => (
        <PlaceCard key={p.id} item={p} group={meta?.groups.find((g) => g.id === p.g)} onPress={() => go({ id: p.id })} />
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
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  chips: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 40, justifyContent: 'center' },
  spinner: { marginVertical: spacing.md },
  more: { alignSelf: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, minHeight: 44, justifyContent: 'center' },
});
