import { Image } from 'expo-image';
import { ChevronRight } from 'lucide-react-native';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { TownArt } from '@/components/TownArt';
import { placeArt } from '@/core/presence/place-art';
import { townById, townName } from '@/core/presence/braj-towns';
import { useTheme } from '@/theme/ThemeProvider';
import { displayName, groupLabel } from './search';
import { commonsImageUrl } from './text';
import type { AtlasGroup, AtlasItem } from './types';

/**
 * One famous place as a card: its photograph when there is one, otherwise the painted temple illustration
 * (also shown while the photograph loads and when it cannot be loaded).
 */
export const PlaceCard = memo(function PlaceCard({ item, group, onPress }: { item: AtlasItem; group?: AtlasGroup; onPress: () => void }) {
  const { colors, language } = useTheme();
  const [failed, setFailed] = useState(false);
  const name = displayName(item, language);
  const town = townById(item.town);
  const sub = [group ? groupLabel(group, language) : '', town ? townName(town, language) : ''].filter(Boolean).join(' · ');
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${name}, ${sub}` : name} style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.pic}>
        <TownArt art={placeArt(item.n.en ?? item.n.raw ?? item.id)} style={StyleSheet.absoluteFill} />
        {item.img && !failed ? (
          <Image source={{ uri: commonsImageUrl(item.img, 360) }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="disk" transition={200} recyclingKey={item.id} onError={() => setFailed(true)} accessible={false} />
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="body" display weight="bold" numberOfLines={2} maxScale={1.2}>{name}</AppText>
        {sub ? <AppText variant="caption" roboto color="textSecondary" numberOfLines={1} maxScale={1.2}>{sub}</AppText> : null}
      </View>
      <ChevronRight size={18} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 7, paddingRight: 12, borderRadius: 17 },
  pic: { width: 88, height: 80, borderRadius: radius.md, overflow: 'hidden' },
  body: { flex: 1, gap: 4, justifyContent: 'center' },
});
