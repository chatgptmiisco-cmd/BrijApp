import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { mix, withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { TILE_WASH } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

export type ModuleTone = 'blush' | 'sand' | 'parchment' | 'cream' | 'rose' | 'maroon';

/**
 * Module entry card: a tinted wash, a numbered icon disc, a serif title and one line of copy, with the
 * module's painting rising from the lower-right corner. The painting is decorative; text sits on the open side.
 */
export function ModuleCard({
  title,
  subtitle,
  icon: Icon,
  image,
  tone,
  onPress,
  height = 240,
  large = false,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  image: ImageSource | null;
  tone: ModuleTone;
  onPress: () => void;
  height?: number;
  /** Feature size: bigger title and painting. */
  large?: boolean;
}) {
  const { theme, colors, isDark } = useTheme();
  const maroon = tone === 'maroon';
  const wash: readonly [string, string] = maroon
    ? theme.gradients.brand
    : isDark
      ? [mix(colors.card, colors.primary, 0.14), mix(colors.card, colors.accent, 0.1)]
      : TILE_WASH[tone];
  const fg = maroon ? colors.onHero : colors.text;
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${subtitle}`}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.card,
        { height, transform: [{ translateY: hovered ? -4 : 0 }] },
        { transitionProperty: 'transform, box-shadow', transitionDuration: '220ms', boxShadow: hovered ? '0 20px 40px rgba(60,20,20,0.2)' : '0 6px 18px rgba(60,20,20,0.09)' } as never,
        focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
      ]}
    >
      {({ hovered }: { hovered?: boolean }) => (
        <>
          <LinearGradient colors={wash} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {image ? (
            <Image
              source={image}
              contentFit="contain"
              contentPosition="bottom right"
              accessible={false}
              style={[styles.art, large && { width: '60%', height: '92%' }, { transform: [{ scale: hovered ? 1.05 : 1 }] }, { transitionProperty: 'transform', transitionDuration: '500ms' } as never]}
            />
          ) : null}
          <View style={styles.body}>
            <View style={[styles.disc, { backgroundColor: maroon ? withAlpha('#FFFFFF', 0.16) : withAlpha(colors.primary, 0.1) }]}>
              <Icon size={22} color={maroon ? colors.onHero : colors.primary} strokeWidth={2} />
            </View>
            <View style={styles.texts}>
              <AppText display variant="title" style={[{ color: fg }, large && { fontSize: 38, lineHeight: 46 }]} numberOfLines={2}>
                {title}
              </AppText>
              <AppText variant={large ? 'bodyLarge' : 'small'} serif style={{ color: maroon ? withAlpha(colors.onHero, 0.86) : colors.textSecondary }} numberOfLines={3}>
                {subtitle}
              </AppText>
            </View>
            <View style={styles.open}>
              <ArrowRight size={18} color={maroon ? colors.onHero : colors.primary} />
            </View>
          </View>
        </>
      )}
    </WebPressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, overflow: 'hidden', cursor: 'pointer' as never },
  art: { position: 'absolute', right: 0, bottom: 0, width: '52%', height: '78%' },
  body: { flex: 1, padding: 24, justifyContent: 'space-between' },
  disc: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  texts: { gap: 6, maxWidth: '56%' },
  open: { position: 'absolute', left: 24, bottom: 22, opacity: 0 },
});
