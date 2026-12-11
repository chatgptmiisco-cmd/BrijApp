import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { atlasEnabled, loadAtlas } from './atlas-data';
import { GROUP_COLORS } from './map-icons';
import { buildIndex, displayName, groupLabel, search } from './search';
import { str } from './strings';

/** Explore search → Braj Atlas places (dev/staging builds only; renders nothing in production). */
export function ExploreAtlasHits({ query }: { query: string }) {
  const { colors, language } = useTheme();
  const router = useRouter();
  const bundle = useMemo(() => (atlasEnabled() ? loadAtlas() : null), []);
  const index = useMemo(() => (bundle ? buildIndex(bundle.places.filter((p) => p.k === 'L' || p.k === 'D')) : []), [bundle]);
  const hits = useMemo(() => (bundle && query.trim().length >= 2 ? search(index, query, {}, 6) : []), [bundle, index, query]);
  if (!bundle || hits.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <AppText variant="subtitle" weight="semibold" accessibilityRole="header">{str('title', language)}</AppText>
      {hits.map((p) => (
        <PressableScale
          key={p.id}
          onPress={() => router.push({ pathname: '/settings/atlas', params: { id: p.id } } as never)}
          accessibilityRole="button"
          accessibilityLabel={displayName(p, language)}
          style={[styles.row, { backgroundColor: colors.card, borderColor: colors.separator }]}
        >
          <View style={[styles.dot, { backgroundColor: GROUP_COLORS[p.g] ?? colors.primary }]} />
          <View style={styles.text}>
            <AppText weight="semibold" numberOfLines={1}>{displayName(p, language)}</AppText>
            <AppText variant="small" color="textSecondary" numberOfLines={1}>{groupLabel(bundle.groups.find((g) => g.id === p.g), language)}{p.set ? ` · ${p.set}` : ''}</AppText>
          </View>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, minHeight: 56 },
  dot: { width: 12, height: 36, borderRadius: 6 },
  text: { flex: 1, gap: 2 },
});
