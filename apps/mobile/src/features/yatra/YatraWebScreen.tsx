import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowRight, History, PencilLine, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { withAlpha } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { TownArt } from '@/components/TownArt';
import { LocationMap } from '@/core/maps/LocationMap';
import { townById, townName, type BrijTown } from '@/core/presence/braj-towns';
import { townArt } from '@/core/presence/place-art';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { STATE_LABEL } from '@/features/home/HomeScreen';
import { useYatraStore } from '@/stores/yatra-store';
import { GOLD_LINE } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { webArt, webArtAny, HERO_NAMES } from '@/web/artwork';
import { Image } from 'expo-image';
import { TownPicture } from '@/web/ui/TownPicture';
import { Arch } from '@/web/ui/Arch';
import { Grid } from '@/web/ui/Grid';
import { ImageCard } from '@/web/ui/ImageCard';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebPage } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { formatKm } from './format';
import { ActiveJourney, StartPanel } from './YatraScreen';

const DESTINATION_IDS = ['Govardhan', 'Vrindavan', 'Barsana', 'Nandgaon'] as const;

/** A decorative parikrama circuit: a dotted loop with waypoints. It states nothing about any real route. */
function Circuit({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.62} viewBox="0 0 420 260" pointerEvents="none">
      <Path d="M30 190 C 70 60, 190 20, 250 70 S 380 110, 392 170 S 280 240, 200 214 S 12 238, 30 190 Z" fill="none" stroke={GOLD_LINE} strokeWidth={2.2} strokeDasharray="2 9" strokeLinecap="round" opacity={0.85} />
      {[
        [30, 190],
        [250, 70],
        [392, 170],
        [200, 214],
      ].map(([x, y], i) => (
        <Circle key={i} cx={x} cy={y} r={6} fill={GOLD_LINE} opacity={0.9} />
      ))}
    </Svg>
  );
}

function LinkTile({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.tile,
        { backgroundColor: hovered ? colors.primarySoft : colors.card, borderColor: colors.separator },
        { transitionProperty: 'background-color, transform', transitionDuration: '180ms', transform: [{ translateX: hovered ? 4 : 0 }] } as never,
        focused && ({ outline: `2px solid ${colors.primary}`, outlineOffset: 2 } as never),
      ]}
    >
      <View style={[styles.tileDisc, { backgroundColor: colors.primarySoft }]}>
        <Icon size={22} color={colors.primary} />
      </View>
      <AppText display variant="subtitle" color="heading" style={styles.flex}>
        {label}
      </AppText>
      <ArrowRight size={20} color={colors.primary} />
    </WebPressable>
  );
}

function Numeral({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  return (
    <View style={styles.numeral}>
      <AppText display variant="metric" style={{ color: colors.onHero, fontSize: isMobile ? 40 : 64, lineHeight: isMobile ? 48 : 72 }}>
        {value}
      </AppText>
      <AppText variant="caption" weight="bold" style={{ color: withAlpha(colors.onHero, 0.75), letterSpacing: track(2) }}>
        {label.toUpperCase()}
      </AppText>
    </View>
  );
}

/** Slim page header: the arch window and a dotted circuit are the identity; it stays small so the map and controls lead. */
function YatraHeader({ title, body, hill, recording }: { title: string; body: string; hill?: BrijTown; recording: boolean }) {
  const { t } = useTranslation();
  const { theme, colors } = useTheme();
  const { isMobile } = useBreakpoint();
  const heroImage = webArtAny(HERO_NAMES.yatra);
  return (
    <View style={[styles.header, { borderRadius: isMobile ? 22 : 28, paddingHorizontal: isMobile ? 20 : 32, minHeight: isMobile ? 96 : 124 }]}>
      <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {heroImage ? (
        <Image source={heroImage} contentFit="cover" contentPosition="right" accessible={false} style={[styles.headerImage, { opacity: 0.9, maskImage: 'linear-gradient(to right, transparent 0%, #000 65%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 65%)' } as never]} />
      ) : null}
      {!isMobile && !heroImage ? (
        <View style={styles.headerCircuit} pointerEvents="none">
          <Circuit size={300} />
        </View>
      ) : null}
      <View style={styles.headerText}>
        <AppText variant="caption" weight="bold" style={{ color: GOLD_LINE, letterSpacing: track(2.4) }}>
          {t('modules.yatra.name').toUpperCase()}
        </AppText>
        <AppText display variant={isMobile ? 'title' : 'headline'} style={{ color: colors.onHero, fontSize: isMobile ? 26 : 36, lineHeight: isMobile ? 32 : 44 }} numberOfLines={1} role="heading" aria-level={2}>
          {title}
        </AppText>
        <AppText variant="body" serif style={{ color: withAlpha(colors.onHero, 0.82) }} numberOfLines={isMobile ? 2 : 1}>
          {body}
        </AppText>
      </View>
      {recording ? <View style={[styles.liveDot, { backgroundColor: '#E8B84B' }]} /> : null}
      <View style={styles.headerActions}>
        <GuideHelpButton tourId="yatra" onHero />
      </View>
      {hill && !isMobile ? (
        <View style={styles.headerArch}>
          <Arch width={74} height={92}>
            {webArt('yatra-arch-govardhan-parikrama') ? <Image source={webArt('yatra-arch-govardhan-parikrama')} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} /> : <TownArt art={townArt(hill)} style={StyleSheet.absoluteFill} />}
          </Arch>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Browser Yatra: a workspace. The map and the journey controls are the page; a slim header carries the identity. Idle: the start panel
 * beside a large map. Recording: GPS status, distance, time, Pause and Finish in a column beside the live map (all above the fold),
 * with no onboarding banner or town discovery ahead of them. The recording, permissions and review flow are the phone screen's own
 * components, so every action behaves exactly as on the phone.
 */
export function YatraWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, theme, colors } = useTheme();
  const { isWide, isMobile, columns } = useBreakpoint();
  const { height: vh } = useWindowDimensions();
  const open = useYatraStore((s) => s.open);
  const stats = useYatraStore((s) => s.stats);
  const refresh = useYatraStore((s) => s.refresh);
  const [foregroundOnly, setForegroundOnly] = useState(false);
  const intl = intlLocaleFor(language);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const destinations = DESTINATION_IDS.map((id) => townById(id)).filter((x): x is BrijTown => !!x);
  const hill = destinations[0];
  // The workspace fills what is left of the window under the top bar and the slim header.
  const workspaceMap = Math.max(440, Math.min(720, vh - 72 - 124 - 120));

  return (
    <WebPage>
      {open && isMobile ? null : <YatraHeader
        title={open ? t(STATE_LABEL[open.state] ?? 'yatra.recording') : t('ui.yatraIntroTitle')}
        body={open ? open.name : t('ui.yatraIntroBody')}
        hill={hill}
        recording={open?.state === 'RECORDING'}
      />}

      <Reveal>
        <TourTarget id="yatra.main">
          {open ? (
            <ActiveJourney session={open} foregroundOnly={foregroundOnly} workspace={isWide} controlsFirst={!isWide} mapHeight={isWide ? workspaceMap : isMobile ? 300 : 400} />
          ) : isWide ? (
            <View style={styles.cols}>
              <View style={styles.leftCol}>
                <StartPanel onForegroundOnly={setForegroundOnly} stats={stats} intl={intl} hideMap />
                <Panel padding={24}>
                  <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
                    {t('web.pathStays').toUpperCase()}
                  </AppText>
                  <AppText variant="body" serif color="textSecondary" style={{ marginTop: 8 }}>
                    {t('yatra.whyLocation')}
                  </AppText>
                </Panel>
              </View>
              <Panel padding={12} style={[styles.mapCol, { borderRadius: 28 }]}>
                <LocationMap height={workspaceMap} />
              </Panel>
            </View>
          ) : (
            <StartPanel onForegroundOnly={setForegroundOnly} stats={stats} intl={intl} mapHeight={isMobile ? 240 : 360} />
          )}
        </TourTarget>
      </Reveal>
      {open ? null : <GuideOffer tourId="yatra" />}
      {open && isWide ? (
        <Panel padding={20}>
          <View style={styles.note}>
            <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
              {t('web.pathStays').toUpperCase()}
            </AppText>
            <AppText variant="small" serif color="textSecondary" style={styles.flex}>
              {t('yatra.whyLocation')}
            </AppText>
            <WebButton kind="quiet" icon={History} label={t('yatra.historyCta')} onPress={() => router.push('/journey/history')} />
          </View>
        </Panel>
      ) : null}

      {stats.savedCount > 0 ? (
        <Reveal>
          <View style={[styles.band, { borderRadius: isMobile ? 24 : 32 }]}>
            <View style={StyleSheet.absoluteFill}>
              <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.gradients.brand[1] }]} />
            </View>
            <AppText variant="caption" weight="bold" style={{ color: GOLD_LINE, letterSpacing: track(3) }}>
              {t('web.soFar').toUpperCase()}
            </AppText>
            <View style={[styles.numerals, isMobile && { flexDirection: 'column', gap: 20 }]}>
              <Numeral value={t('yatra.km', { value: formatKm(stats.gpsDistanceM + stats.manualDistanceM, intl) })} label={t('web.totalDistance')} />
              <Numeral value={String(stats.savedCount)} label={t('web.journeysSaved')} />
              <Numeral value={String(stats.completedCount)} label={t('web.journeysCompleted')} />
            </View>
          </View>
        </Reveal>
      ) : null}

      <View style={styles.block}>
        <SectionHead title={t('web.yatraMore')} />
        <TourTarget id="yatra.history">
          <Grid columns={isMobile ? 1 : 2} gap={20}>
            <LinkTile icon={History} label={t('yatra.historyCta')} onPress={() => router.push('/journey/history')} />
            {!open ? <LinkTile icon={PencilLine} label={t('yatra.manualCta')} onPress={() => router.push('/journey/manual')} /> : <View />}
          </Grid>
        </TourTarget>
      </View>

      <View style={styles.block}>
        <SectionHead title={t('web.placesHeading')} subtitle={t('web.placesSub')} action={t('ui.exploreViewAll')} onAction={() => router.push('/brij-towns' as never)} />
        <Grid columns={Math.min(columns, 4)} gap={isMobile ? 16 : 24}>
          {destinations.map((town) => (
            <ImageCard
              key={town.id}
              background={<TownPicture town={town} />}
              title={townName(town, language)}
              eyebrow={town.state}
              meta={town.temples.length > 0 ? t('web.templesListed', { count: town.temples.length }) : undefined}
              height={isMobile ? 220 : 280}
              accessibilityLabel={t('web.openTown', { name: townName(town, language) })}
              onPress={() => router.push({ pathname: '/town', params: { id: town.id } } as never)}
            />
          ))}
        </Grid>
      </View>
      <View style={{ height: 1, backgroundColor: colors.separator, opacity: 0 }} />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  cols: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  leftCol: { width: 400, gap: 16, flexShrink: 0 },
  mapCol: { flex: 1, minWidth: 0 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' },
  header: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 20 },
  headerText: { flex: 1, minWidth: 0, gap: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  headerImage: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '62%' },
  headerCircuit: { position: 'absolute', right: 120, top: 8, opacity: 0.55 },
  headerArch: {},
  liveDot: { width: 10, height: 10, borderRadius: 5 },
  block: { gap: 24 },
  flex: { flex: 1 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 84, paddingHorizontal: 22, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, cursor: 'pointer' as never },
  tileDisc: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  band: { overflow: 'hidden', paddingVertical: 44, paddingHorizontal: 40, gap: 24 },
  numerals: { flexDirection: 'row', gap: 64, flexWrap: 'wrap' },
  numeral: { gap: 4 },
});
