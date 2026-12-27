import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { Flower2, Footprints, Headphones, HeartHandshake, Mic, Moon, Stamp, Sun, Sunrise } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { withAlpha } from '@mera-braj/design-tokens';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { UpdateAppliedModal } from '@/core/updates/UpdateAppliedModal';
import { BRIJ_TOWNS, templeName, townName } from '@/core/presence/braj-towns';
import { AppText } from '@/components/AppText';
import { TourTarget } from '@/features/guide/TourTarget';
import { MODULE_META } from '@/features/modules/module-meta';
import { formatDuration, formatKm } from '@/features/yatra/format';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useModuleEnabled } from '@/stores/server-flags-store';
import { useYatraStore } from '@/stores/yatra-store';
import { artwork } from '@/theme/artwork';
import { tileArtworkKey } from '@/theme/artwork-keys';
import { GOLD_LINE } from '@/theme/devotional';
import { APPROVED_HERO_ARTWORK } from '@/theme/images';
import { useTheme } from '@/theme/ThemeProvider';
import { webArt, webArtAny, HERO_NAMES } from '@/web/artwork';
import { Grid } from '@/web/ui/Grid';
import { TownPicture } from '@/web/ui/TownPicture';
import { ImageCard } from '@/web/ui/ImageCard';
import { ModuleCard } from '@/web/ui/ModuleCard';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebHero } from '@/web/ui/WebHero';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { STATE_LABEL } from './HomeScreen';
import { PracticeBoard } from './HomePracticeWeb';
import { decideHeroAction, greetingPeriod } from './home-state';

/**
 * Browser Home. Same data, stores and actions as the phone Home, composed as a darshan-style landing page: a cinematic
 * hero (the one primary action comes from the real Yatra state), "your practice" as three designed panels, the modules
 * as an asymmetric feature grid, a featured town with its listed temples, and a closing invitation.
 */
export function HomeWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors, theme } = useTheme();
  const { isWide, isTablet, isMobile } = useBreakpoint();
  const refreshYatra = useYatraStore((s) => s.refresh);
  const refreshSankalp = useSankalpStore((s) => s.refresh);
  const open = useYatraStore((s) => s.open);
  const yatraEnabled = useModuleEnabled('yatra');
  const shravanEnabled = useModuleEnabled('shravan');
  const passportEnabled = useModuleEnabled('passport');
  const sankalpEnabled = useModuleEnabled('sankalp');
  const sevaEnabled = useModuleEnabled('seva');
  // Mera Bhajan needs the phone's recorder and engine: the browser build offers it in development and staging only.
  const showBhajan = previewFeaturesEnabled();
  const [now] = useState(() => new Date());
  const period = greetingPeriod(now.getHours());
  const PeriodIcon = period === 'evening' ? Moon : period === 'morning' ? Sunrise : Sun;
  const action = decideHeroAction(open);
  const intl = intlLocaleFor(language);
  const dateText = (() => {
    try {
      return new Intl.DateTimeFormat(intl, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
    } catch {
      return now.toDateString();
    }
  })();

  useFocusEffect(
    useCallback(() => {
      void refreshYatra();
      void refreshSankalp();
    }, [refreshYatra, refreshSankalp]),
  );

  const go = (m: keyof typeof MODULE_META) => () => router.push(MODULE_META[m].route);
  const gap = isMobile ? 16 : 24;

  const live =
    action.showsProgress && open ? (
      <Panel padding={22} style={styles.glass}>
        <View accessible accessibilityLabel={`${t(STATE_LABEL[open.state] ?? 'yatra.recording')}. ${t('yatra.km', { value: formatKm(open.distanceM, intl) })}. ${formatDuration(open.activeMs)}`} accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <AppText variant="caption" weight="bold" style={{ color: '#F1D9A0', letterSpacing: track(2) }}>
            {t(STATE_LABEL[open.state] ?? 'yatra.recording').toUpperCase()}
          </AppText>
          <AppText display variant="headline" style={{ color: '#FFFFFF', fontSize: 38, lineHeight: 46 }}>
            {t('yatra.km', { value: formatKm(open.distanceM, intl) })}
          </AppText>
          <AppText variant="bodyLarge" style={{ color: 'rgba(255,255,255,0.86)' }}>
            {formatDuration(open.activeMs)}
          </AppText>
        </View>
      </Panel>
    ) : null;

  // The asymmetric feature layout needs all five modules; if any is switched off, the enabled ones flow into a plain grid.
  const modulesComposite = isWide && yatraEnabled && shravanEnabled && passportEnabled && sankalpEnabled && sevaEnabled;
  const moduleList = [
    { key: 'yatra', on: true, title: t('modules.yatra.name'), subtitle: t('ui.shortYatra'), icon: Footprints, tone: 'blush' as const, image: artwork(tileArtworkKey('journey')), onPress: go('yatra') },
    { key: 'shravan', on: shravanEnabled, title: t('modules.shravan.name'), subtitle: t('ui.shortShravan'), icon: Headphones, tone: 'maroon' as const, image: artwork(tileArtworkKey('shravan')), onPress: go('shravan') },
    { key: 'passport', on: passportEnabled, title: t('modules.passport.name'), subtitle: t('ui.shortPassport'), icon: Stamp, tone: 'parchment' as const, image: artwork(tileArtworkKey('passport')), onPress: go('passport') },
    { key: 'sankalp', on: sankalpEnabled, title: t('modules.sankalp.name'), subtitle: t('ui.shortSankalp'), icon: Flower2, tone: 'sand' as const, image: artwork(tileArtworkKey('sankalp')), onPress: go('sankalp') },
    { key: 'seva', on: sevaEnabled, title: t('modules.seva.name'), subtitle: t('ui.shortSeva'), icon: HeartHandshake, tone: 'cream' as const, image: artwork(tileArtworkKey('seva')), onPress: go('seva') },
  ].filter((m) => m.on);
  const feature = BRIJ_TOWNS[0]!;
  const sideTowns = BRIJ_TOWNS.slice(1, 5);
  const moreTowns = BRIJ_TOWNS.slice(5, 19);
  const openTown = (id: string) => router.push({ pathname: '/town', params: { id } } as never);
  const temples = feature.temples.slice(0, 5);

  return (
    <WebPage>
      <TourTarget id="home.hero">
        <WebHero
          image={webArtAny(HERO_NAMES.home) ?? artwork('homeHero') ?? APPROVED_HERO_ARTWORK}
          minHeight={isMobile ? 420 : 560}
          kicker={t('home.greeting')}
          title={t('home.heroTitle')}
          body={t('ui.greetSub')}
          aside={live}
          actions={
            <>
              <WebButton kind="gold" icon={Footprints} label={t(action.labelKey)} disabled={!yatraEnabled} onPress={() => router.navigate(action.route)} />
              <WebButton kind="glass" icon={Headphones} label={t('modules.shravan.name')} onPress={go('shravan')} />
            </>
          }
          extra={
            <View style={styles.today}>
              <PeriodIcon size={18} color={GOLD_LINE} />
              <AppText variant="small" weight="semibold" style={{ color: 'rgba(255,255,255,0.9)' }}>
                {`${t(`ui.greet_${period}`)}  ·  ${dateText}`}
              </AppText>
            </View>
          }
        />
      </TourTarget>
      {!yatraEnabled ? (
        <AppText variant="small" color="textSecondary">
          {t('home.startParikramaSoon')}
        </AppText>
      ) : null}

      <View style={styles.section}>
        <SectionHead kicker={t('web.yourBrij')} title={t('web.quickActions')} />
        <PracticeBoard />
      </View>

      <View style={styles.section}>
        <SectionHead title={t('home.modulesTitle')} subtitle={t('home.modulesSubtitle')} />
        <TourTarget id="home.modules">
          {modulesComposite ? (
            <View style={styles.bento}>
              <View style={[styles.bentoCol, { flex: 7 }]}>
                <Reveal>
                  <ModuleCard large height={360} title={t('modules.yatra.name')} subtitle={t('ui.shortYatra')} icon={Footprints} tone="blush" image={webArt('bento-yatra-giriraj-path') ?? artwork(tileArtworkKey('journey'))} onPress={go('yatra')} />
                </Reveal>
                <View style={styles.bentoPair}>
                  <Reveal delay={80} style={styles.flex1}>
                    <ModuleCard height={250} title={t('modules.passport.name')} subtitle={t('ui.shortPassport')} icon={Stamp} tone="parchment" image={webArt('bento-passport-stamp') ?? artwork(tileArtworkKey('passport'))} onPress={go('passport')} />
                  </Reveal>
                  <Reveal delay={160} style={styles.flex1}>
                    <ModuleCard height={250} title={t('modules.sankalp.name')} subtitle={t('ui.shortSankalp')} icon={Flower2} tone="sand" image={webArt('bento-sankalp-diya-lotus') ?? artwork(tileArtworkKey('sankalp'))} onPress={go('sankalp')} />
                  </Reveal>
                </View>
              </View>
              <View style={[styles.bentoCol, { flex: 5 }]}>
                <Reveal delay={60}>
                  <ModuleCard large height={400} title={t('modules.shravan.name')} subtitle={t('ui.shortShravan')} icon={Headphones} tone="maroon" image={webArt('bento-shravan-flute-moon') ?? artwork(tileArtworkKey('shravan'))} onPress={go('shravan')} />
                </Reveal>
                <Reveal delay={140}>
                  <ModuleCard height={210} title={t('modules.seva.name')} subtitle={t('ui.shortSeva')} icon={HeartHandshake} tone="cream" image={webArt('bento-seva-offering') ?? artwork(tileArtworkKey('seva'))} onPress={go('seva')} />
                </Reveal>
              </View>
            </View>
          ) : (
            <Grid columns={isWide ? 3 : isTablet ? 2 : 1} gap={gap}>
              {moduleList.map((m, i) => (
                <Reveal key={m.key} delay={i * 70}>
                  <ModuleCard height={isMobile ? 190 : 270} title={m.title} subtitle={m.subtitle} icon={m.icon} tone={m.tone} image={m.image} onPress={m.onPress} />
                </Reveal>
              ))}
            </Grid>
          )}
          {showBhajan ? (
            <View style={{ marginTop: gap }}>
              <Reveal>
                <ModuleCard large={!isMobile} height={isMobile ? 190 : 200} title={t('bhajan.title')} subtitle={t('bhajan.sub')} icon={Mic} tone="rose" image={webArt('bento-bhajan-flute-harmonium') ?? artwork('icon.flute')} onPress={() => router.push('/bhajan' as Href)} />
              </Reveal>
            </View>
          ) : null}
        </TourTarget>
      </View>

      <View style={styles.section}>
        <SectionHead
          kicker={t('presence.townsTitle')}
          title={t('web.placesHeading')}
          subtitle={t('web.placesSub')}
          action={t('ui.exploreViewAll')}
          onAction={() => router.push('/brij-towns' as never)}
        />
        <View style={[styles.townRow, !isWide && { flexDirection: 'column' }]}>
          <WebPressable
            accessibilityRole="link"
            accessibilityLabel={t('web.openTown', { name: townName(feature, language) })}
            onPress={() => openTown(feature.id)}
            style={({ hovered, focused }) => [
              styles.featureTown,
              { height: isMobile ? 420 : 470, transform: [{ translateY: hovered ? -4 : 0 }] },
              { transitionProperty: 'transform, box-shadow', transitionDuration: '240ms', boxShadow: hovered ? '0 26px 50px rgba(60,20,20,0.3)' : '0 10px 28px rgba(60,20,20,0.16)' } as never,
              isWide && { flex: 1.05 },
              focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 3 } as never),
            ]}
          >
            <TownPicture town={feature} />
            <LinearGradient colors={['rgba(20,6,10,0.88)', 'rgba(20,6,10,0.35)', 'rgba(20,6,10,0)']} locations={[0, 0.55, 1]} start={{ x: 0, y: 1 }} end={{ x: 0.6, y: 0 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={styles.featureText} pointerEvents="none">
              <AppText variant="caption" weight="bold" style={{ color: '#F1D9A0', letterSpacing: track(2.4) }}>
                {`${t('web.featuredTown')} · ${feature.state}`.toUpperCase()}
              </AppText>
              <AppText display variant="display" style={{ color: '#FFFFFF', fontSize: isMobile ? 40 : 54, lineHeight: isMobile ? 48 : 62 }}>
                {townName(feature, language)}
              </AppText>
              {temples.length > 0 ? (
                <View style={styles.chips}>
                  {temples.map((tp) => (
                    <View key={tp.en} style={styles.chip}>
                      <AppText variant="small" weight="semibold" style={{ color: '#FFFFFF' }} numberOfLines={1}>
                        {templeName(tp, language)}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          </WebPressable>
          <View style={[styles.sideTowns, isWide && { flex: 1 }]}>
            <Grid columns={isMobile ? 1 : 2} gap={gap}>
              {sideTowns.map((town) => (
                <ImageCard
                  key={town.id}
                  background={<TownPicture town={town} />}
                  title={townName(town, language)}
                  eyebrow={town.state}
                  meta={town.temples.length > 0 ? t('web.templesListed', { count: town.temples.length }) : undefined}
                  height={isMobile ? 200 : isWide ? 223 : 230}
                  accessibilityLabel={t('web.openTown', { name: townName(town, language) })}
                  onPress={() => openTown(town.id)}
                />
              ))}
            </Grid>
          </View>
        </View>
        <View style={styles.pills}>
          <AppText variant="small" weight="bold" color="textSecondary" style={{ marginRight: 4 }}>
            {t('web.moreTowns')}
          </AppText>
          {moreTowns.map((town) => (
            <WebPressable
              key={town.id}
              accessibilityRole="link"
              accessibilityLabel={t('web.openTown', { name: townName(town, language) })}
              onPress={() => openTown(town.id)}
              style={({ hovered, focused }) => [
                styles.pill,
                { borderColor: colors.border, backgroundColor: hovered ? colors.primary : colors.card },
                focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
              ]}
            >
              {({ hovered }: { hovered?: boolean }) => (
                <AppText variant="small" weight="semibold" style={{ color: hovered ? colors.onPrimary : colors.text }}>
                  {townName(town, language)}
                </AppText>
              )}
            </WebPressable>
          ))}
        </View>
      </View>

      <Reveal>
        <View style={[styles.closing, { borderRadius: isMobile ? 24 : 36 }]}>
          <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={[styles.closingGlow, { backgroundColor: withAlpha(GOLD_LINE, 0.16) }]} />
          {artwork('deco.lotus-divider') ? <Image source={artwork('deco.lotus-divider')} contentFit="contain" accessible={false} style={styles.divider} /> : null}
          <AppText display variant="display" align="center" style={{ color: colors.onHero, fontSize: isMobile ? 26 : 38, lineHeight: isMobile ? 36 : 52, maxWidth: 820 }}>
            {t('onboarding.tagline')}
          </AppText>
          <View style={styles.closingActions}>
            <WebButton kind="gold" icon={Footprints} label={t(action.labelKey)} disabled={!yatraEnabled} onPress={() => router.navigate(action.route)} />
            <WebButton kind="glass" label={t('nav.explore')} onPress={() => router.navigate('/explore')} />
          </View>
        </View>
      </Reveal>
      <UpdateAppliedModal />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  section: { gap: 28 },
  flex1: { flex: 1, minWidth: 0 },
  bento: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  bentoCol: { gap: 24, minWidth: 0 },
  bentoPair: { flexDirection: 'row', gap: 24 },
  glass: { backgroundColor: 'rgba(20,6,10,0.55)', borderColor: 'rgba(255,255,255,0.18)' },
  today: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  townRow: { flexDirection: 'row', gap: 24, alignItems: 'stretch' },
  featureTown: { borderRadius: 32, overflow: 'hidden', cursor: 'pointer' as never, justifyContent: 'flex-end' },
  featureText: { padding: 32, gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', maxWidth: 260 },
  sideTowns: { minWidth: 0 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  pill: { minHeight: 40, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, justifyContent: 'center', cursor: 'pointer' as never, transitionProperty: 'background-color', transitionDuration: '160ms' as never },
  closing: { overflow: 'hidden', alignItems: 'center', gap: 28, paddingVertical: 64, paddingHorizontal: 24 },
  closingGlow: { position: 'absolute', top: -160, alignSelf: 'center', width: 640, height: 400, borderRadius: 320, filter: 'blur(100px)' as never },
  divider: { width: 220, height: 40, opacity: 0.9 },
  closingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
});
