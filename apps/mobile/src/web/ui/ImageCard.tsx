import { LinearGradient } from 'expo-linear-gradient';
import { track } from './tracking';
import { ArrowUpRight } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

/**
 * Image-led destination card. The artwork (any node: a painted town scene, a story picture) fills the
 * card and slowly zooms on hover; a dark veil at the bottom carries the white title, so text is always
 * readable whatever the picture. The whole card is one link/button with a spoken label.
 */
export function ImageCard({
  background,
  title,
  eyebrow,
  meta,
  height = 280,
  onPress,
  accessibilityLabel,
  badge,
}: {
  background: ReactNode;
  title: string;
  eyebrow?: string;
  meta?: string;
  height?: number;
  onPress: () => void;
  accessibilityLabel?: string;
  badge?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.card,
        { height, backgroundColor: colors.surface, transform: [{ translateY: hovered ? -4 : 0 }] },
        { transitionProperty: 'transform, box-shadow', transitionDuration: '220ms', boxShadow: hovered ? '0 22px 44px rgba(60,20,20,0.26)' : '0 8px 22px rgba(60,20,20,0.12)' } as never,
        focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
      ]}
    >
      {({ hovered }: { hovered?: boolean }) => (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ scale: hovered ? 1.06 : 1 }] }, { transitionProperty: 'transform', transitionDuration: '600ms' } as never]}>
            {background}
          </View>
          <LinearGradient colors={['rgba(20,6,10,0)', 'rgba(20,6,10,0.78)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          {badge ? <View style={styles.badge}>{badge}</View> : null}
          <View style={styles.text} pointerEvents="none">
            {eyebrow ? (
              <AppText variant="caption" weight="bold" style={{ color: '#F1D9A0', letterSpacing: track(1.6) }} numberOfLines={1}>
                {eyebrow.toUpperCase()}
              </AppText>
            ) : null}
            <AppText display variant="title" style={{ color: '#FFFFFF', fontSize: 21, lineHeight: 29, flexShrink: 1 }} numberOfLines={2}>
              {title}
            </AppText>
            {meta ? (
              <AppText variant="small" style={{ color: 'rgba(255,255,255,0.86)' }} numberOfLines={2}>
                {meta}
              </AppText>
            ) : null}
          </View>
          <View style={styles.arrow} pointerEvents="none">
            <ArrowUpRight size={18} color="#FFFFFF" />
          </View>
        </>
      )}
    </WebPressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', cursor: 'pointer' as never },
  text: { position: 'absolute', left: 18, right: 54, bottom: 18, gap: 3 },
  arrow: { position: 'absolute', right: 16, bottom: 18, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  badge: { position: 'absolute', top: 14, left: 14 },
});
