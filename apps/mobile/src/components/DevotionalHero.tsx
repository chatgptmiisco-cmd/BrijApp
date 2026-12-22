import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { artwork } from '@/theme/artwork';
import { type ArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Reusable devotional banner: text and actions on the left, artwork on the right fading into the ground
 * so there is no visible rectangle. The painting comes from the artwork registry slot (see
 * docs/design/asset-manifest.json); until a file is supplied the vector illustration is drawn instead,
 * with no layout change. `maroon` is the brand wash with light text, `light` is an ivory ground with dark
 * text (Explore header).
 */
export function DevotionalHero({
  artworkKey,
  fallbackArt,
  title,
  subtitle,
  variant = 'maroon',
  minHeight = 168,
  children,
}: {
  artworkKey: ArtworkKey | null;
  fallbackArt: ArtName;
  title: string;
  subtitle?: string;
  variant?: 'maroon' | 'light';
  minHeight?: number;
  children?: ReactNode;
}) {
  const { theme, colors } = useTheme();
  const image = artwork(artworkKey);
  const maroon = variant === 'maroon';
  const ground = maroon ? theme.gradients.brand[1] : colors.background;
  const textColor = maroon ? 'onHero' : 'text';
  const subColor = maroon ? 'onHero' : 'textSecondary';

  return (
    <View style={[styles.wrap, { minHeight, backgroundColor: ground }]}>
      {maroon ? (
        <LinearGradient
          colors={theme.gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View pointerEvents="none" style={styles.art}>
        {image ? (
          <>
            <Image source={image} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} accessible={false} />
            <LinearGradient
              colors={[ground, withAlpha(ground, 0.55), withAlpha(ground, 0)]}
              locations={[0, 0.32, 0.64]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : (
          <View style={styles.fallback}>
            <Art name={fallbackArt} width={150} onBrand={maroon} opacity={maroon ? 0.5 : 0.9} />
          </View>
        )}
      </View>
      <View style={styles.body}>
        <AppText variant="headline" display color={textColor} accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color={subColor} style={styles.sub}>
            {subtitle}
          </AppText>
        ) : null}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.xxl, overflow: 'hidden', justifyContent: 'flex-end' },
  art: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '62%' },
  fallback: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingRight: spacing.md },
  body: { padding: spacing.xl, gap: spacing.sm, maxWidth: '68%' },
  sub: { opacity: 0.92 },
});
