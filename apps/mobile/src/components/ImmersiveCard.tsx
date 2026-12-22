import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { useTheme } from '@/theme/ThemeProvider';

export type ImmersiveVariant = 'brand' | 'tint' | 'accent';

interface ImmersiveCardProps {
  title: string;
  subtitle?: string;
  art: ArtName;
  /** Real artwork when a file exists (artwork registry); the vector `art` is the fallback. */
  image?: ImageSource | null;
  variant?: ImmersiveVariant;
  /** Fixed card height; the illustration is sized and positioned from it. */
  height?: number;
  /** e.g. "Preview". Shown as a pill and spoken with the title. */
  status?: string;
  onPress?: () => void;
  accessibilityHint?: string;
}

/**
 * Illustrated feature card: text on one side, a Brij motif cropped into the other. The `brand`
 * variant sits on the theme's brand gradient (light text); `tint` and `accent` use faint washes.
 */
export function ImmersiveCard({
  title,
  subtitle,
  art,
  image,
  variant = 'brand',
  height = 132,
  status,
  onPress,
  accessibilityHint,
}: ImmersiveCardProps) {
  const { theme, colors } = useTheme();
  const onBrand = variant === 'brand';
  const textColor = onBrand ? 'onHero' : 'text';
  const subColor = onBrand ? 'onHero' : 'textSecondary';
  const artWidth = Math.round(height * 1.05);

  const content = (
    <View style={[styles.card, { height }]}>
      {onBrand ? (
        <LinearGradient
          colors={theme.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: variant === 'tint' ? colors.primarySoft : colors.accentSoft },
          ]}
        />
      )}
      <View pointerEvents="none" style={[styles.art, { right: -artWidth * 0.12, bottom: -artWidth * 0.08 }]}>
        {image ? (
          <Image source={image} style={{ width: artWidth, height: artWidth }} contentFit="contain" accessible={false} />
        ) : (
          <Art name={art} width={artWidth} onBrand={onBrand} opacity={onBrand ? 0.85 : 1} />
        )}
      </View>
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="bold" color={textColor} numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText
            variant="small"
            color={subColor}
            numberOfLines={3}
            style={onBrand ? styles.onBrandSub : undefined}
          >
            {subtitle}
          </AppText>
        ) : null}
        {status ? (
          <View style={styles.pill}>
            <StatusPill label={status} tone="neutral" dot={false} />
          </View>
        ) : null}
      </View>
    </View>
  );

  if (!onPress) return content;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={status ? `${title}. ${status}` : title}
      accessibilityHint={accessibilityHint ?? subtitle}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, overflow: 'hidden', justifyContent: 'center' },
  art: { position: 'absolute' },
  text: {
    maxWidth: '62%',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  onBrandSub: { opacity: 0.88 },
  pill: { marginTop: spacing.xs },
});
