import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Building2, Check, ChevronLeft, HandHeart, History, Package, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tileWash } from '@/theme/devotional';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { IconButton } from '@/components/IconButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { PlaceCard } from '@/components/discovery';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useChoices, useContentList } from '@/core/content/content-service';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { artForKey } from '@/features/shravan/story-view';
import {
  campaignsOfNgo,
  campaignsOfType,
  toCampaignView,
  toNgoView,
  type CampaignType,
  type CampaignView,
  type NgoView,
} from './seva-view';

const CAMPAIGN_ART = ['hills', 'tulsi', 'lotus'] as const;

function useSevaData() {
  const { language } = useTheme();
  const ngos = useContentList('ngo');
  const campaigns = useContentList('campaign');
  const interest = useChoices('seva_interest');
  const ngoViews = useMemo(() => ngos.items.map((n) => toNgoView(n, language)), [ngos.items, language]);
  const campaignViews = useMemo(() => campaigns.items.map((c) => toCampaignView(c, language)), [campaigns.items, language]);
  return { ngos: ngoViews, campaigns: campaignViews, interest, loaded: ngos.loaded && campaigns.loaded };
}

const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);

function VerifiedBadge({ ngo }: { ngo: NgoView }) {
  const { t } = useTranslation();
  // shown only when the content carries a verification; nothing is implied otherwise
  return ngo.verified ? <StatusPill label={t('ui.sevaVerified')} tone="success" /> : null;
}

function CampaignRow({ c, ngoName, onOpen, interested = false }: { c: CampaignView; ngoName: string; onOpen: () => void; interested?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const tag = interested ? t('ui.svInterestedTag') : c.type === 'goods' ? t('ui.svGoodsTag') : c.type === 'volunteer' ? t('ui.sevaVolunteer') : '';
  return (
    <PlaceCard
      art={artForKey(c.id, CAMPAIGN_ART)}
      title={c.title}
      line={[ngoName, c.sample ? t('ui.sevaDemo') : ''].filter((x) => x !== '').join(' · ')}
      onPress={onOpen}
      trailing={
        tag !== '' ? (
          <View style={[styles.tag, { backgroundColor: interested ? mix(colors.card, colors.success, 0.16) : colors.primarySoft }]}>
            {interested ? <Check size={14} color={colors.success} strokeWidth={2.4} /> : null}
            <AppText variant="caption" roboto weight="medium" color={interested ? 'success' : 'primary'} maxScale={1.2}>
              {tag}
            </AppText>
          </View>
        ) : undefined
      }
    />
  );
}

function SevaTile({ icon: Icon, title, sub, tone, onPress }: { icon: LucideIcon; title: string; sub: string; tone: 'blush' | 'sand'; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={styles.sevaTile}
    >
      <LinearGradient colors={tileWash(tone, colors, isDark, mix)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Icon size={30} color={colors.primary} strokeWidth={2} />
      <AppText variant="caption" display color="heading" align="center" numberOfLines={2} maxScale={1.25}>
        {title}
      </AppText>
      <AppText variant="caption" roboto color="textSecondary" align="center" numberOfLines={3} maxScale={1.15}>
        {sub}
      </AppText>
    </PressableScale>
  );
}

/* ------------------------------------------------------------------ hub */

export function SevaHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, colors } = useTheme();
  const { ngos, campaigns, interest, loaded } = useSevaData();
  const [tab, setTab] = useState<'open' | 'mine'>('open');
  const ngoName = (id: string) => ngos.find((n) => n.id === id)?.name ?? '';
  const mine = campaigns.filter((c) => interest.chosen.has(c.id));
  const list = tab === 'open' ? campaigns : mine;
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <View style={styles.titleRow}>
        <IconButton icon={ChevronLeft} size={24} accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.backBtn} />
        <View style={styles.grow}>
          <AppText variant="headline" display color="text" accessibilityRole="header">
            {t('modules.seva.name')}
          </AppText>
          <AppText variant="small" roboto color="textSecondary">
            {t('ui.svSub')}
          </AppText>
        </View>
      </View>

      <View style={styles.banner}>
        <LinearGradient colors={theme.gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {image ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Image source={image} contentFit="cover" contentPosition="right top" style={StyleSheet.absoluteFill} accessible={false} />
            <LinearGradient colors={[deep, withAlpha(deep, 0.8), withAlpha(deep, 0)]} locations={[0.22, 0.42, 0.68]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          </View>
        ) : null}
        <View style={styles.bannerText}>
          <AppText variant="headline" display italic color="onHero" accessibilityRole="header">
            {t('ui.svBanner')}
          </AppText>
          <View style={styles.rule}>
            <View style={styles.ruleLine} />
            <View style={styles.ruleDiamond} />
            <View style={styles.ruleLine} />
          </View>
          <AppText variant="small" serif color="onHero">
            {t('ui.svBannerSub')}
          </AppText>
        </View>
      </View>

      <View style={styles.tileRow}>
        <SevaTile icon={HandHeart} title={t('ui.sevaVolunteer')} sub={t('ui.svVolSub')} tone="blush" onPress={() => router.push(path('/seva/campaigns', { type: 'volunteer' }))} />
        <SevaTile icon={Package} title={t('ui.sevaGoods')} sub={t('ui.svGoodsSub')} tone="sand" onPress={() => router.push(path('/seva/campaigns', { type: 'goods' }))} />
        <SevaTile icon={Building2} title={t('ui.sevaOrganisations')} sub={t('ui.svOrgSub')} tone="blush" onPress={() => router.push(path('/seva/ngos'))} />
        <SevaTile icon={History} title={t('ui.sevaMine')} sub={t('ui.svMineSub')} tone="sand" onPress={() => router.push(path('/seva/mine'))} />
      </View>

      {campaigns.some((c) => c.sample) || ngos.some((n) => n.sample) ? <StatusPill label={t('ui.sevaPreviewShort')} tone="warning" /> : null}

      <View style={styles.sectionHead}>
        <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.grow}>
          {t('ui.sevaOpportunities')}
        </AppText>
        <PressableScale onPress={() => router.push(path('/seva/campaigns'))} accessibilityRole="button" accessibilityLabel={t('ui.exploreViewAll')} style={styles.viewAll}>
          <AppText variant="small" roboto weight="medium" color="primary">
            {t('ui.exploreViewAll')}
          </AppText>
          <ArrowRight size={16} color={colors.primary} />
        </PressableScale>
      </View>
      <SegmentedControl
        accessibilityLabel={t('ui.sevaOpportunities')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'open', label: t('ui.svOpen', { n: campaigns.length }) },
          { value: 'mine', label: t('ui.svMyInterest', { n: mine.length }) },
        ]}
      />

      {!loaded ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : list.length === 0 ? (
        <AppText color="textSecondary">{tab === 'mine' ? t('ui.sevaMineEmptyBody') : t('ui.contentEmptyHint')}</AppText>
      ) : (
        <View style={styles.list}>
          {list.map((c) => (
            <CampaignRow
              key={c.id}
              c={c}
              ngoName={ngoName(c.ngoId)}
              interested={interest.chosen.has(c.id)}
              onOpen={() => router.push(path('/seva/campaign', { id: c.id }))}
            />
          ))}
        </View>
      )}
      <AppText variant="caption" roboto color="textSecondary" align="center">
        {t('ui.sevaNoDonation')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ NGO directory + profile */

export function NgoDirectoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { ngos, loaded } = useSevaData();
  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.sevaOrganisations')} back />
      {!loaded ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : ngos.length === 0 ? (
        <EmptyState icon={Building2} title={t('ui.sevaNoNgos')} body={t('ui.contentEmptyHint')} />
      ) : (
        ngos.map((n) => (
          <ListRow
            key={n.id}
            icon={Building2}
            title={n.name}
            subtitle={[n.city, n.sample ? t('ui.sevaDemo') : ''].filter((x) => x !== '').join(' · ')}
            onPress={() => router.push(path('/seva/ngo', { id: n.id }))}
          />
        ))
      )}
    </AppScreen>
  );
}

export function NgoProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ngos, campaigns, loaded } = useSevaData();
  const ngo = ngos.find((n) => n.id === id);
  const mine = ngo ? campaignsOfNgo(campaigns, ngo.id) : [];

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.sevaOrganisations')} back />
      {!loaded ? (
        <SkeletonLoader height={160} borderRadius={radius.xl} />
      ) : !ngo ? (
        <EmptyState icon={Building2} title={t('ui.sevaNotFound')} body="" />
      ) : (
        <>
          <View style={[styles.cover, { backgroundColor: colors.accentSoft }]}>
            <Art name="lotus" width={110} />
          </View>
          <View style={styles.tags}>
            <StatusPill label={ngo.city} tone="primary" />
            <VerifiedBadge ngo={ngo} />
            {ngo.sample ? <StatusPill label={t('ui.sevaDemo')} tone="warning" /> : null}
          </View>
          <AppText variant="title" accessibilityRole="header">
            {ngo.name}
          </AppText>
          <AppText color="textSecondary">{ngo.about}</AppText>
          {!ngo.verified ? (
            <AppText variant="caption" color="textSecondary">
              {t('ui.sevaNotVerified')}
            </AppText>
          ) : null}
          <AppText variant="subtitle" accessibilityRole="header">
            {t('ui.campaignsTitle')}
          </AppText>
          {mine.length === 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('ui.noCampaigns')}
            </AppText>
          ) : (
            mine.map((c) => <CampaignRow key={c.id} c={c} ngoName="" onOpen={() => router.push(path('/seva/campaign', { id: c.id }))} />)
          )}
        </>
      )}
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ campaign list + details + mine */

export function CampaignListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { type } = useLocalSearchParams<{ type?: string }>();
  const kind: CampaignType | 'all' = type === 'volunteer' || type === 'goods' ? type : 'all';
  const { ngos, campaigns, loaded } = useSevaData();
  const list = campaignsOfType(campaigns, kind);
  const title = kind === 'goods' ? t('ui.sevaGoods') : kind === 'volunteer' ? t('ui.sevaVolunteer') : t('ui.sevaOpportunities');
  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={title} back />
      {!loaded ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : list.length === 0 ? (
        <EmptyState icon={kind === 'goods' ? Package : HandHeart} title={t('ui.sevaNoneHere')} body={t('ui.sevaNoneHereBody')} />
      ) : (
        list.map((c) => (
          <CampaignRow
            key={c.id}
            c={c}
            ngoName={ngos.find((n) => n.id === c.ngoId)?.name ?? ''}
            onOpen={() => router.push(path('/seva/campaign', { id: c.id }))}
          />
        ))
      )}
    </AppScreen>
  );
}

export function CampaignDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { ngos, campaigns, interest, loaded } = useSevaData();
  const c = campaigns.find((x) => x.id === id);
  const ngo = ngos.find((n) => n.id === c?.ngoId);
  const interested = id ? interest.chosen.has(id) : false;

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.campaignsTitle')} back />
      {!loaded ? (
        <SkeletonLoader height={160} borderRadius={radius.xl} />
      ) : !c ? (
        <EmptyState icon={HandHeart} title={t('ui.sevaNotFound')} body="" />
      ) : (
        <>
          <View style={[styles.cover, { backgroundColor: colors.primarySoft }]}>
            <Art name={artForKey(c.id, CAMPAIGN_ART)} width={130} />
          </View>
          <View style={styles.tags}>
            {c.type !== '' ? <StatusPill label={c.type === 'goods' ? t('ui.sevaGoods') : t('ui.sevaVolunteer')} tone="primary" /> : null}
            {c.sample ? <StatusPill label={t('ui.sevaDemo')} tone="warning" /> : null}
          </View>
          <AppText variant="title" accessibilityRole="header">
            {c.title}
          </AppText>
          <AppText color="textSecondary">{c.about}</AppText>
          {c.goal !== '' ? <AppText weight="semibold">{`${t('ui.campaignGoal')}: ${c.goal}`}</AppText> : null}
          {ngo ? (
            <ListRow
              icon={Building2}
              title={ngo.name}
              subtitle={ngo.city}
              onPress={() => router.push(path('/seva/ngo', { id: ngo.id }))}
            />
          ) : null}
          {interested ? (
            <SecondaryButton label={t('ui.sevaInterested')} onPress={() => void interest.toggle(c.id)} />
          ) : (
            <PrimaryButton label={t('ui.sevaInterest')} onPress={() => void interest.toggle(c.id)} />
          )}
          <AppText variant="caption" color="textSecondary">
            {t('ui.sevaLocalOnly')}
          </AppText>
        </>
      )}
    </AppScreen>
  );
}

export function MySevaScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { ngos, campaigns, interest, loaded } = useSevaData();
  const mine = campaigns.filter((c) => interest.chosen.has(c.id));
  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('ui.sevaMine')} back />
      {!loaded ? (
        <SkeletonLoader height={72} borderRadius={radius.xl} />
      ) : mine.length === 0 ? (
        <EmptyState icon={History} title={t('ui.sevaMineEmpty')} body={t('ui.sevaMineEmptyBody')} />
      ) : (
        <>
          <AppText variant="small" color="textSecondary">
            {t('ui.sevaLocalOnly')}
          </AppText>
          {mine.map((c) => (
            <CampaignRow
              key={c.id}
              c={c}
              ngoName={ngos.find((n) => n.id === c.ngoId)?.name ?? ''}
              onOpen={() => router.push(path('/seva/campaign', { id: c.id }))}
            />
          ))}
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 46, height: 46, borderRadius: 23 },
  banner: { height: 150, borderRadius: 20, overflow: 'hidden', justifyContent: 'center' },
  bannerText: { paddingHorizontal: 20, gap: spacing.xs, maxWidth: '62%' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 130, marginVertical: 4 },
  ruleLine: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: '#E6C885' },
  ruleDiamond: { width: 6, height: 6, backgroundColor: '#E6C885', transform: [{ rotate: '45deg' }] },
  tileRow: { flexDirection: 'row', gap: spacing.sm },
  sevaTile: { overflow: 'hidden', flex: 1, alignItems: 'center', gap: 4, paddingTop: 14, paddingBottom: 12, paddingHorizontal: 4, borderRadius: 18 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
  list: { gap: spacing.sm },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, paddingHorizontal: 11, borderRadius: radius.pill },
  hero: { borderRadius: radius.xxl, padding: spacing.xl, gap: spacing.xs, overflow: 'hidden', minHeight: 130, justifyContent: 'flex-end' },
  heroArt: { position: 'absolute', right: -10, top: -6, opacity: 0.85 },
  heroText: { maxWidth: '72%' },
  grid: { gap: spacing.md },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  featured: { borderRadius: radius.xxl, padding: spacing.lg, gap: spacing.sm },
  featuredArt: { borderRadius: radius.xl, height: 120, alignItems: 'center', justifyContent: 'center' },
  cover: { borderRadius: radius.xxl, height: 140, alignItems: 'center', justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
