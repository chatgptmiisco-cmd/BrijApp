import { Image, type ImageProps, type ImageSource } from 'expo-image';
import { track } from './tracking';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { GOLD_LINE } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { Reveal } from './Reveal';
import { useBreakpoint } from './breakpoints';

/**
 * Full-width editorial hero: a deep brand wash, the artwork anchored right and dissolving into the wash,
 * a gold kicker, an oversized serif headline, supporting copy and an action row. `aside` is an optional
 * glass panel (live status) that sits at the lower right on wide screens and stacks below on narrow ones.
 */
export function WebHero({
  image,
  imagePosition = 'right center',
  kicker,
  title,
  body,
  actions,
  aside,
  extra,
  art,
  minHeight = 520,
}: {
  image?: ImageSource | null;
  imagePosition?: ImageProps['contentPosition'];
  kicker: string;
  title: string;
  body?: string;
  actions?: ReactNode;
  aside?: ReactNode;
  /** Optional slim row under the actions (date, status chips). */
  extra?: ReactNode;
  /** Optional framed artwork (e.g. an `Arch`) at the right edge of the hero, instead of a full-bleed `image`. Hidden on phones. */
  art?: ReactNode;
  minHeight?: number;
}) {
  const { theme, colors } = useTheme();
  const { isMobile, isTablet, isWide } = useBreakpoint();
  const deep = theme.gradients.brand[1];
  const size = isMobile ? 36 : isTablet ? 46 : 58;
  return (
    <View style={[styles.hero, { minHeight: isMobile ? Math.min(minHeight, 460) : minHeight, borderRadius: isMobile ? 24 : 36 }]}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {image ? (
        <View pointerEvents="none" style={[styles.imageWrap, isMobile ? { width: '100%', opacity: 0.3 } : [MASK, { width: isTablet ? '58%' : '62%' }]]}>
          <View {...({ dataSet: { mb: 'kenburns' } } as object)} style={StyleSheet.absoluteFill}>
            <Image source={image} contentFit="cover" contentPosition={imagePosition} accessible={false} style={StyleSheet.absoluteFill} />
          </View>
          <LinearGradient colors={[withAlpha(deep, 0), withAlpha(deep, 0.7)]} locations={[0.5, 1]} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      <View pointerEvents="none" {...({ dataSet: { mb: 'glow' } } as object)} style={[styles.glow, { backgroundColor: withAlpha(GOLD_LINE, 0.18) }]} />
      <View style={[styles.content, { padding: isMobile ? 24 : isTablet ? 40 : 56 }]}>
        <View style={[styles.copy, { maxWidth: isMobile ? '100%' : isTablet ? '64%' : '62%' }]}>
          <Reveal>
            <AppText variant="caption" weight="bold" style={{ color: GOLD_LINE, letterSpacing: track(3) }}>
              {kicker.toUpperCase()}
            </AppText>
          </Reveal>
          <Reveal delay={80}>
            <View style={styles.rule}>
              <View style={[styles.line, { backgroundColor: GOLD_LINE }]} />
              <View style={[styles.diamond, { backgroundColor: GOLD_LINE }]} />
            </View>
          </Reveal>
          <Reveal delay={140}>
            <AppText display variant="display" role="heading" aria-level={1} style={{ color: colors.onHero, fontSize: size, lineHeight: Math.round(size * 1.14) }}>
              {title}
            </AppText>
          </Reveal>
          {body ? (
            <Reveal delay={220}>
              <AppText variant="bodyLarge" serif style={{ color: withAlpha(colors.onHero, 0.9), fontSize: isMobile ? 16 : 19, lineHeight: isMobile ? 26 : 30 }}>
                {body}
              </AppText>
            </Reveal>
          ) : null}
          {actions ? (
            <Reveal delay={300} style={styles.actions}>
              {actions}
            </Reveal>
          ) : null}
          {extra ? <Reveal delay={380}>{extra}</Reveal> : null}
        </View>
        {art && !isMobile ? <View pointerEvents="none" style={[styles.art, { right: isTablet ? 24 : 72 }]}>{art}</View> : null}
        {aside ? <View style={[styles.aside, isWide && styles.asideWide]}>{aside}</View> : null}
      </View>
    </View>
  );
}

/** The picture fades into the brand wash on its left edge (a mask, so there is no visible seam whatever the theme). */
const MASK = { maskImage: 'linear-gradient(to right, transparent 0%, #000 42%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 42%)' } as never;

const styles = StyleSheet.create({
  hero: { overflow: 'hidden', justifyContent: 'flex-end' },
  glow: { position: 'absolute', left: -120, top: -140, width: 520, height: 520, borderRadius: 260, filter: 'blur(90px)' as never },
  imageWrap: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '68%' },
  content: { flex: 1, justifyContent: 'flex-end', gap: 24 },
  copy: { gap: 18 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 6, width: 96 },
  line: { flex: 1, height: 1.5, opacity: 0.8 },
  diamond: { width: 7, height: 7, transform: [{ rotate: '45deg' }] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
  aside: { alignSelf: 'stretch' },
  art: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  asideWide: { position: 'absolute', right: 40, bottom: 40, width: 320, alignSelf: 'auto' },
});
