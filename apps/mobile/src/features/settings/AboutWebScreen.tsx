import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { Flower2, Footprints, Headphones, HeartHandshake, RefreshCw, Stamp, Users, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { BrijMark } from '@/components/BrijMark';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { SettingsRow, SettingsWebFrame } from './SettingsWebFrame';

const MODULES: readonly { key: string; icon: LucideIcon }[] = [
  { key: 'yatra', icon: Footprints },
  { key: 'shravan', icon: Headphones },
  { key: 'passport', icon: Stamp },
  { key: 'sankalp', icon: Flower2 },
  { key: 'parivar', icon: Users },
  { key: 'seva', icon: HeartHandshake },
];

/** /settings/about: the mark, the name and version, what is inside the app. In-app update checks do not exist on the web, so that block says how the web version updates. */
export function AboutWebScreen() {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const version = Constants.expoConfig?.version ?? '';
  return (
    <SettingsWebFrame section="about" title={t('about.title')} lead={t('about.intro')}>
      <Reveal>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, isWide ? styles.heroWide : null]}>
          <BrijMark size={isMobile ? 120 : 150} />
          <View style={[styles.heroText, isWide ? styles.heroTextWide : null]}>
            <AppText display variant="display" color="onPrimary" align={isWide ? 'left' : 'center'} role="heading" aria-level={2}>
              {t('common.appName')}
            </AppText>
            <AppText variant="body" align={isWide ? 'left' : 'center'} style={styles.gold}>
              {t('home.greeting')}
            </AppText>
            <AppText variant="bodyLarge" color="onPrimary" align={isWide ? 'left' : 'center'} serif>
              {t('onboarding.tagline')}
            </AppText>
            {version ? (
              <View style={styles.versionPill}>
                <AppText variant="small" color="onPrimary">
                  {t('common.version', { version })}
                </AppText>
              </View>
            ) : null}
          </View>
        </LinearGradient>
      </Reveal>

      <Reveal delay={80}>
        <View style={styles.section}>
          <AppText display variant="title" color="heading" role="heading" aria-level={2}>
            {t('about.inside')}
          </AppText>
          <Grid columns={isMobile ? 1 : 2} gap={16}>
            {MODULES.map(({ key, icon }) => (
              <Panel key={key} padding={8}>
                <SettingsRow icon={icon} title={t(`modules.${key}.name`)} subtitle={t(`modules.${key}.tagline`)} />
              </Panel>
            ))}
          </Grid>
        </View>
      </Reveal>

      <Reveal delay={140}>
        <Panel padding={8}>
          <SettingsRow icon={RefreshCw} title={t('updates.title')} subtitle={t('web.settings.aboutUpdates')} />
        </Panel>
      </Reveal>

      <AppText variant="small" align="center" style={{ color: colors.textSecondary }}>
        {t('about.madeFor')}
      </AppText>
    </SettingsWebFrame>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 20, borderRadius: 28, paddingVertical: 36, paddingHorizontal: 28, overflow: 'hidden' },
  heroWide: { flexDirection: 'row', gap: 40, paddingHorizontal: 44 },
  heroText: { alignItems: 'center', gap: 8 },
  heroTextWide: { flex: 1, alignItems: 'flex-start' },
  gold: { color: '#F3DDA6', fontStyle: 'italic' },
  versionPill: { marginTop: 8, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)' },
  section: { gap: 16 },
});
