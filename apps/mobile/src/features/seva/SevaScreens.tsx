import { useLocalSearchParams, useRouter } from 'expo-router';
import { Building2, HandHeart, History, Package } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { ActionTile } from '@/components/ActionTile';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { MediaRow } from '@/components/discovery';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useChoices, useContentList } from '@/core/content/content-service';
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

function CampaignRow({ c, ngoName, onOpen }: { c: CampaignView; ngoName: string; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <MediaRow
      art={artForKey(c.id, CAMPAIGN_ART)}
      title={c.title}
      subtitle={[ngoName, c.sample ? t('ui.sevaDemo') : ''].filter((x) => x !== '').join(' · ')}
      onPress={onOpen}
      accessibilityLabel={`${c.title}. ${ngoName}`}
    />
  );
}

/* ------------------------------------------------------------------ hub */

export function SevaHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { ngos, campaigns, loaded } = useSevaData();
  const featured = campaigns[0];
  const rest = campaigns.slice(1);
  const ngoName = (id: string) => ngos.find((n) => n.id === id)?.name ?? '';

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('modules.seva.name')} back />
      <View style={[styles.hero, { backgroundColor: colors.accentSoft }]}>
        <View pointerEvents="none" style={styles.heroArt}>
          <Art name="lotus" width={120} />
        </View>
        <AppText variant="title" color="primary" style={styles.heroText} accessibilityRole="header">
          {t('ui.sevaHeroTitle')}
        </AppText>
        <AppText variant="small" color="textSecondary" style={styles.heroText}>
          {t('ui.sevaHeroSub')}
        </AppText>
      </View>

      <View style={styles.grid}>
        <View style={styles.gridRow}>
          <ActionTile title={t('ui.sevaVolunteer')} icon={HandHeart} tone="tint" onPress={() => router.push(path('/seva/campaigns', { type: 'volunteer' }))} />
          <ActionTile title={t('ui.sevaGoods')} icon={Package} tone="tint" onPress={() => router.push(path('/seva/campaigns', { type: 'goods' }))} />
        </View>
        <View style={styles.gridRow}>
          <ActionTile title={t('ui.sevaOrganisations')} icon={Building2} tone="tint" onPress={() => router.push(path('/seva/ngos'))} />
          <ActionTile title={t('ui.sevaMine')} icon={History} tone="tint" onPress={() => router.push(path('/seva/mine'))} />
        </View>
      </View>

      {campaigns.some((c) => c.sample) || ngos.some((n) => n.sample) ? <StatusPill label={t('ui.sevaPreviewShort')} tone="warning" /> : null}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('ui.sevaOpportunities')}
      </AppText>
      {!loaded ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : !featured ? (
        <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
      ) : (
        <>
          <PressableScale
            onPress={() => router.push(path('/seva/campaign', { id: featured.id }))}
            accessibilityRole="button"
            accessibilityLabel={`${featured.title}. ${ngoName(featured.ngoId)}`}
            style={[styles.featured, { backgroundColor: colors.card }]}
          >
            <View style={[styles.featuredArt, { backgroundColor: colors.primarySoft }]}>
              <Art name={artForKey(featured.id, CAMPAIGN_ART)} width={110} />
            </View>
            <AppText variant="caption" color="textSecondary">
              {[ngoName(featured.ngoId), featured.sample ? t('ui.sevaDemo') : ''].filter((x) => x !== '').join(' · ')}
            </AppText>
            <AppText variant="bodyLarge" weight="bold">
              {featured.title}
            </AppText>
            <AppText variant="small" color="textSecondary" numberOfLines={2}>
              {featured.about}
            </AppText>
            <PrimaryButton label={t('ui.sevaViewOpportunity')} onPress={() => router.push(path('/seva/campaign', { id: featured.id }))} />
          </PressableScale>
          {rest.map((c) => (
            <CampaignRow key={c.id} c={c} ngoName={ngoName(c.ngoId)} onOpen={() => router.push(path('/seva/campaign', { id: c.id }))} />
          ))}
        </>
      )}
      <AppText variant="caption" color="textSecondary">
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
    <AppScreen edges={['top', 'bottom']}>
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
    <AppScreen edges={['top', 'bottom']}>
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
    <AppScreen edges={['top', 'bottom']}>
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
    <AppScreen edges={['top', 'bottom']}>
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
    <AppScreen edges={['top', 'bottom']}>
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
