import { type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { mix, radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { FadedArt } from '@/components/FadedArt';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { TILE_WASH } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';

export type TileTone = 'blush' | 'sand' | 'parchment' | 'cream' | 'rose' | 'maroon';

interface FeatureTileProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: TileTone;
  /** Painting for this tile (artwork registry). The vector `art` is drawn when there is no file. */
  image?: ImageSource | null;
  /** The image is a transparent cut-out (drawn whole, no veil). */
  cutout?: boolean;
  /** Width of the painting as a share of the tile (default 52%). */
  imageWidth?: `${number}%`;
  art?: ArtName;
  /** Width of the vector scene in dp (default 84). */
  artWidth?: number;
  status?: string;
  minHeight?: number;
  onPress: () => void;
}

/**
 * Compact module tile: icon disc and serif title on top, one line of copy below, and the painting melting
 * into the bottom-right corner. Text never sits over the painting: copy is limited to the open side.
 */
export function FeatureTile({
  title,
  subtitle,
  icon: Icon,
  tone = 'blush',
  image,
  cutout = false,
  imageWidth = '52%',
  art,
  artWidth = 84,
  status,
  minHeight = 124,
  onPress,
}: FeatureTileProps) {
  const { theme, colors, isDark } = useTheme();
  const maroon = tone === 'maroon';
  const surface = maroon ? theme.gradients.brand[1] : tone === 'blush' ? colors.primarySoft : colors.accentSoft;
  const derived: readonly [string, string] =
    tone === 'blush'
      ? [mix(colors.primarySoft, '#F6C6C0', 0.4), mix(colors.primarySoft, '#FFFFFF', 0.7)]
      : tone === 'sand'
        ? [mix(colors.accentSoft, '#FFF1D8', 0.5), mix(colors.accentSoft, '#D8B66A', 0.35)]
        : [mix(colors.accentSoft, '#FFF4EA', 0.55), mix(colors.accentSoft, '#E7D4BC', 0.4)];
  const wash: readonly [string, string] = isDark || tone === 'maroon' ? derived : TILE_WASH[tone];
  const maroonWash: readonly [string, string] = isDark ? theme.gradients.brand : TILE_WASH.maroon;
  const sub = maroon ? 'onHero' : 'textSecondary';

  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={status ? `${title}. ${status}` : title}
      accessibilityHint={subtitle}
      style={[styles.tile, { minHeight, backgroundColor: surface }]}
    >
      {!maroon ? (
        <LinearGradient
          colors={wash}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {maroon ? (
        <LinearGradient
          colors={maroonWash}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {image ? (
        <FadedArt source={image} surface={surface} object={cutout} width={imageWidth} />
      ) : art ? (
        <View pointerEvents="none" style={styles.vector}>
          <Art name={art} width={artWidth} onBrand={maroon} opacity={0.95} />
        </View>
      ) : null}
      <View style={styles.top}>
        <View style={[styles.disc, { backgroundColor: colors.card }]}>
          <Icon size={22} color={colors.primary} strokeWidth={2} />
        </View>
        <View style={styles.copy}>
          <AppText variant="bodyLarge" display color={maroon ? 'onHero' : 'heading'} numberOfLines={3} maxScale={1.4}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" serif color={sub} numberOfLines={3} style={maroon ? styles.onMaroon : undefined}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
      {status ? (
        <View style={styles.pill}>
          <StatusPill label={status} tone="neutral" dot={false} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  copy: { flex: 1, gap: spacing.xxs, paddingTop: 2 },
  disc: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  onMaroon: { opacity: 0.9 },
  pill: { alignSelf: 'flex-start' },
  vector: { position: 'absolute', right: 0, bottom: 0 },
});
