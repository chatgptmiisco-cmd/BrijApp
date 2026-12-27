import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { GateSplitContext } from '@/web/ui/gate-context';
import { track } from '@/web/ui/tracking';
import { useBreakpoint } from '@/web/ui/breakpoints';

const GOLD = '#E6C885';
const SPLIT_MIN = 900;

/**
 * Frame for the first-run and sign-in routes in the browser. From 900 px wide the page splits: a painted brand panel on the
 * left and the screen itself in a centred column on the right. Below that the phone layout is used unchanged.
 */
export function GateLayout({ children }: { children: ReactNode }) {
  const { width } = useBreakpoint();
  const { theme, colors } = useTheme();
  const { t } = useTranslation();
  const hero = artwork('homeHero');
  const feather = artwork('icon.peacock-feather');
  if (width < SPLIT_MIN) return <GateSplitContext.Provider value={false}>{children}</GateSplitContext.Provider>;
  const deep = theme.gradients.brand[1];
  return (
    <GateSplitContext.Provider value>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={styles.art}>
          <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.abs} />
          {hero ? <Image source={hero} contentFit="cover" contentPosition="right top" style={styles.abs} accessible={false} /> : null}
          <LinearGradient colors={[withAlpha(deep, 0.1), withAlpha(deep, 0.86)]} locations={[0.25, 1]} style={styles.abs} pointerEvents="none" />
          <View style={styles.artBody}>
            <View style={[styles.disc, { borderColor: GOLD }]}>
              <LinearGradient colors={['#A12A3D', '#6E1727']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.abs} />
              {feather ? <Image source={feather} contentFit="contain" style={styles.feather} accessible={false} /> : null}
            </View>
            <AppText variant="subtitle" display italic style={styles.greeting}>{t('home.greeting')}</AppText>
            <AppText variant="display" display style={[styles.name, { letterSpacing: track(1) }]} accessibilityRole="header">{t('common.appName')}</AppText>
            <View style={styles.orn} accessible={false}>
              <View style={styles.diamond} />
              <View style={styles.line} />
            </View>
            <AppText variant="bodyLarge" style={styles.tagline}>{t('onboarding.tagline')}</AppText>
          </View>
        </View>
        <View style={styles.form}>
          <View style={styles.column}>{children}</View>
        </View>
      </View>
    </GateSplitContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  art: { flex: 1.05, overflow: 'hidden', justifyContent: 'flex-end' },
  abs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  artBody: { padding: 64, gap: 14, maxWidth: 640 },
  disc: { width: 92, height: 92, borderRadius: 46, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  feather: { width: 58, height: 58, transform: [{ rotate: '8deg' }] },
  greeting: { color: GOLD },
  name: { color: '#FFFFFF', fontSize: 52, lineHeight: 60 },
  orn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diamond: { width: 8, height: 8, backgroundColor: GOLD, transform: [{ rotate: '45deg' }] },
  line: { width: 72, height: 1, backgroundColor: GOLD },
  tagline: { color: 'rgba(255,255,255,0.88)', maxWidth: 460 },
  form: { flex: 1, minWidth: 460, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 520 },
});
