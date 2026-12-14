import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2, Gift, Globe, HandHeart, HeartHandshake, Mail, MapPin, MessageCircle, Phone, PlusCircle, Briefcase, Package,
  Search, ShieldCheck, Flag, Settings2, type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton, SecondaryButton, GhostButton } from '@/components/Buttons';
import { FilterChips, SearchField } from '@/components/discovery';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { StatusPill } from '@/components/StatusPill';
import { EmptyState, ErrorState } from '@/components/States';
import { TitleBadge } from '@/components/TitleBadge';
import { artwork } from '@/theme/artwork';
import { tileWash } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { fetchFacets, fetchOrg, myOrgIds, reportOrg, type Facet } from './seva-api';
import {
  BRIJ_PLACE, CATEGORY_IDS, contactActions, EMPTY_FILTERS, HELP_OPTIONS, locationLine, requirementsAreCurrent,
  activeFilterCount, type ContactAction, type HelpOption, type OrgDetail, type SearchFilters,
} from './seva-logic';
import { CATEGORY_ICON, CategoryTag, Check16, Logo, OrgCardView, StatusBadge, useOrgList } from './seva-ui';

const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);

/* ------------------------------------------------------------------ home */

const HELP_TILE: Record<HelpOption, { icon: LucideIcon; tone: 'blush' | 'sand' }> = {
  volunteer: { icon: HandHeart, tone: 'blush' },
  services: { icon: Briefcase, tone: 'sand' },
  goods: { icon: Package, tone: 'blush' },
  donate: { icon: Gift, tone: 'sand' },
};

function Tile({ icon: Icon, title, sub, tone, onPress }: { icon: LucideIcon; title: string; sub: string; tone: 'blush' | 'sand'; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${sub}`} style={styles.tile}>
      <LinearGradient colors={tileWash(tone, colors, isDark, mix)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Icon size={30} color={colors.primary} strokeWidth={2} />
      <AppText variant="small" display weight="semibold" color="heading" align="center" numberOfLines={2} maxScale={1.25}>
        {title}
      </AppText>
      <AppText variant="caption" color="textSecondary" align="center" numberOfLines={3} maxScale={1.15}>
        {sub}
      </AppText>
    </PressableScale>
  );
}

function Section({ title, onAll, children }: { title: string; onAll?: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </AppText>
        {onAll ? (
          <PressableScale onPress={onAll} accessibilityRole="button" accessibilityLabel={`${t('seva.seeAll')}: ${title}`} style={styles.seeAll}>
            <AppText variant="small" weight="semibold" color="primary">
              {t('seva.seeAll')}
            </AppText>
          </PressableScale>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A section of organisations that renders nothing at all unless there is something real to show. */
function OrgStrip({ title, filters, onAll, limit = 3 }: { title: string; filters: SearchFilters; onAll: () => void; limit?: number }) {
  const router = useRouter();
  const list = useOrgList(filters, limit);
  if (list.loading) return <SkeletonLoader height={110} borderRadius={radius.xl} />;
  if (list.items.length === 0) return null;
  return (
    <Section title={title} onAll={onAll}>
      <View style={styles.stack}>
        {list.items.map((o) => (
          <OrgCardView key={o.id} org={o} onOpen={() => router.push(path('/seva/ngo', { id: o.id }))} />
        ))}
      </View>
    </Section>
  );
}

export function SevaHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme } = useTheme();
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');

  const go = (params: Record<string, string> = {}) => router.push(path('/seva/ngos', params));
  const brijFilters = useMemo<SearchFilters>(() => ({ ...EMPTY_FILTERS, ...BRIJ_PLACE }), []);
  const recentFilters = useMemo<SearchFilters>(() => ({ ...EMPTY_FILTERS, sort: 'recent' }), []);

  return (
    <AppScreen edges={['top', 'bottom']} gap={16} stickyFirst>
      <View style={styles.titleRow}>
        <TitleBadge icon={HeartHandshake} />
        <View style={styles.flex}>
          <AppText variant="headline" display color="heading" accessibilityRole="header">
            {t('modules.seva.name')}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t('seva.subtitle')}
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
          <AppText variant="subtitle" display italic color="onHero" accessibilityRole="header">
            {t('seva.quote')}
          </AppText>
        </View>
      </View>

      <PressableScale
        onPress={() => go()}
        accessibilityRole="search"
        accessibilityLabel={t('seva.searchPlaceholder')}
        style={[styles.fakeSearch, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
      >
        <Search size={20} color={theme.colors.primary} />
        <AppText color="textSecondary" numberOfLines={1} style={styles.flex}>
          {t('seva.searchPlaceholder')}
        </AppText>
      </PressableScale>
      <ListRow icon={MapPin} title={t('seva.chooseLocation')} subtitle={t('seva.chooseLocationHint')} onPress={() => go({ filters: '1' })} />

      <View style={styles.grid}>
        <Tile icon={Building2} title={t('seva.explore')} sub={t('seva.exploreSub')} tone="blush" onPress={() => go()} />
        {HELP_OPTIONS.map((h) => (
          <Tile key={h} icon={HELP_TILE[h].icon} title={t(`seva.help.${h}`)} sub={t(`seva.helpSub.${h}`)} tone={HELP_TILE[h].tone} onPress={() => go({ help: h })} />
        ))}
        <Tile icon={PlusCircle} title={t('seva.registerTitle')} sub={t('seva.registerSub')} tone="blush" onPress={() => router.push(path('/seva/register'))} />
      </View>

      <Section title={t('seva.categories')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          {CATEGORY_IDS.map((c) => {
            const Icon = CATEGORY_ICON[c] ?? Building2;
            return (
              <PressableScale key={c} onPress={() => go({ cat: c })} accessibilityRole="button" accessibilityLabel={t(`seva.cat.${c}`)} style={[styles.cat, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon size={24} color={theme.colors.primary} strokeWidth={1.9} />
                <AppText variant="caption" weight="medium" align="center" numberOfLines={2} maxScale={1.2}>
                  {t(`seva.cat.${c}`)}
                </AppText>
              </PressableScale>
            );
          })}
        </ScrollView>
      </Section>

      <OrgStrip title={t('seva.brijOrgs')} filters={brijFilters} onAll={() => go({ region: 'brij' })} />
      <OrgStrip title={t('seva.recent')} filters={recentFilters} onAll={() => go({ sort: 'recent' })} />
      <OrgStrip title={t('seva.acrossIndia')} filters={EMPTY_FILTERS} onAll={() => go()} />

      <AppText variant="caption" color="textSecondary" align="center">
        {t('seva.directNote')}
      </AppText>
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ directory */

type Step = 'main' | 'state' | 'district' | 'city';

function FacetList({ level, filters, onPick }: { level: 'state' | 'district' | 'city'; filters: SearchFilters; onPick: (v: string | null) => void }) {
  const { t } = useTranslation();
  const key = `${level}|${filters.state ?? ''}|${filters.district ?? ''}`;
  const [res, setRes] = useState<{ key: string; data: Facet[] | null } | null>(null);
  const current = filters[level];
  useEffect(() => {
    let live = true;
    void fetchFacets(level, filters.state, filters.district).then((r) => {
      if (live) setRes({ key, data: r.ok ? r.data : null });
    });
    return () => { live = false; };
  }, [key, level, filters.state, filters.district]);
  const facets = res?.key === key ? res.data : undefined;
  const failed = res?.key === key && res.data === null;
  if (failed) return <AppText color="textSecondary">{t('seva.error')}</AppText>;
  if (facets === undefined) return <SkeletonLoader height={120} borderRadius={radius.xl} />;
  if (!facets || facets.length === 0) return <AppText color="textSecondary">{t('seva.noOptions')}</AppText>;
  return (
    <ScrollView style={styles.facetScroll} nestedScrollEnabled>
      <ListRow title={t('seva.anywhere')} selected={current === null} onPress={() => onPick(null)} />
      {facets.map((f) => (
        <ListRow key={f.name} title={f.name} value={String(f.n)} selected={current === f.name} onPress={() => onPick(f.name)} />
      ))}
    </ScrollView>
  );
}

function FilterSheet({ visible, onClose, filters, onChange }: { visible: boolean; onClose: () => void; filters: SearchFilters; onChange: (f: SearchFilters) => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>('main');
  const close = () => {
    setStep('main');
    onClose();
  };
  const set = (patch: Partial<SearchFilters>) => onChange({ ...filters, ...patch });
  const title = step === 'main' ? t('seva.filters') : t(`seva.pick.${step}`);
  return (
    <BottomSheet visible={visible} onClose={close} title={title}>
      {step === 'main' ? (
        <View style={styles.stack}>
          <ListRow icon={MapPin} title={t('seva.pick.state')} value={filters.state ?? t('seva.anywhere')} onPress={() => setStep('state')} />
          {filters.state ? <ListRow title={t('seva.pick.district')} value={filters.district ?? t('seva.anywhere')} onPress={() => setStep('district')} /> : null}
          {filters.state ? <ListRow title={t('seva.pick.city')} value={filters.city ?? t('seva.anywhere')} onPress={() => setStep('city')} /> : null}
          <AppText variant="small" weight="semibold" color="textSecondary">
            {t('seva.contribution')}
          </AppText>
          <View style={styles.wrapRow}>
            {HELP_OPTIONS.map((h) => (
              <FilterPill key={h} label={t(`seva.help.${h}`)} on={filters.help === h} onPress={() => set({ help: filters.help === h ? null : h })} />
            ))}
          </View>
          <AppText variant="small" weight="semibold" color="textSecondary">
            {t('seva.verification')}
          </AppText>
          <View style={styles.wrapRow}>
            <FilterPill label={t('seva.all')} on={!filters.verifiedOnly} onPress={() => set({ verifiedOnly: false })} />
            <FilterPill label={t('seva.verifiedOnly')} on={filters.verifiedOnly} onPress={() => set({ verifiedOnly: true })} />
          </View>
          <View style={styles.sheetActions}>
            <GhostButton label={t('seva.clear')} onPress={() => onChange({ ...EMPTY_FILTERS, q: filters.q })} />
            <PrimaryButton label={t('seva.apply')} onPress={close} />
          </View>
        </View>
      ) : (
        <View style={styles.stack}>
          <FacetList
            level={step}
            filters={filters}
            onPick={(v) => {
              if (step === 'state') set({ state: v, district: null, city: null });
              else if (step === 'district') set({ district: v, city: null });
              else set({ city: v });
              setStep('main');
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}

function FilterPill({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, { backgroundColor: on ? colors.primary : colors.primarySoft }]}>
      <AppText variant="small" weight="semibold" color={on ? 'onPrimary' : 'textSecondary'} maxScale={1.3}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export function OrgListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ help?: string; cat?: string; q?: string; region?: string; sort?: string; filters?: string }>();
  const initial = useMemo<SearchFilters>(() => {
    const help = HELP_OPTIONS.find((h) => h === params.help) ?? null;
    const cat = CATEGORY_IDS.find((c) => c === params.cat) ?? null;
    const place = params.region === 'brij' ? BRIJ_PLACE : {};
    return { ...EMPTY_FILTERS, ...place, q: params.q ?? '', help, category: cat, sort: params.sort === 'recent' ? 'recent' : 'name' };
  }, [params.help, params.cat, params.q, params.region, params.sort]);
  const [filters, setFilters] = useState<SearchFilters>(initial);
  const [sheet, setSheet] = useState(params.filters === '1');
  const list = useOrgList(filters);

  const title = filters.help ? t(`seva.help.${filters.help}`) : t('seva.explore');
  const inBrij = filters.state === BRIJ_PLACE.state && filters.district === BRIJ_PLACE.district;
  const n = activeFilterCount(filters);

  return (
    <AppScreen edges={['top', 'bottom']} gap={12} onRefresh={list.reload} refreshing={list.loading}>
      <AppHeader title={title} />
      {filters.help ? (
        <AppText variant="small" color="textSecondary">
          {t(`seva.helpIntro.${filters.help}`)}
        </AppText>
      ) : null}
      <SearchField value={filters.q} onChangeText={(q) => setFilters({ ...filters, q })} placeholder={t('seva.searchPlaceholder')} clearLabel={t('seva.clearSearch')} pill />
      <FilterChips
        label={t('seva.categories')}
        value={filters.category ?? 'all'}
        onChange={(v) => setFilters({ ...filters, category: v === 'all' ? null : v })}
        options={[{ value: 'all', label: t('seva.all') }, ...CATEGORY_IDS.map((c) => ({ value: c as string, label: t(`seva.cat.${c}`) }))]}
      />
      <View style={styles.wrapRow}>
        <FilterPill label={n > 0 ? `${t('seva.filters')} (${n})` : t('seva.filters')} on={n > 0} onPress={() => setSheet(true)} />
        <FilterPill
          label={t('seva.brijOnly')}
          on={inBrij}
          onPress={() => setFilters(inBrij ? { ...filters, state: null, district: null, city: null } : { ...filters, ...BRIJ_PLACE, city: null })}
        />
      </View>

      {list.loading ? (
        <View style={styles.stack}>
          <SkeletonLoader height={130} borderRadius={radius.xl} />
          <SkeletonLoader height={130} borderRadius={radius.xl} />
        </View>
      ) : list.error ? (
        <ErrorState title={t(list.error === 'unavailable' ? 'seva.unavailable' : 'seva.error')} body={t('seva.errorHint')} onRetry={list.reload} />
      ) : list.items.length === 0 ? (
        <EmptyState icon={Building2} title={t('seva.noResults')} body={t('seva.noResultsHint')} action={{ label: t('seva.clear'), onPress: () => setFilters(EMPTY_FILTERS) }} />
      ) : (
        <View style={styles.stack}>
          {list.items.map((o) => (
            <OrgCardView key={o.id} org={o} onOpen={() => router.push(path('/seva/ngo', { id: o.id }))} />
          ))}
          {!list.done ? <SecondaryButton label={t('seva.showMore')} loading={list.loadingMore} onPress={list.loadMore} /> : null}
        </View>
      )}
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={setFilters} />
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ profile */

const ACTION_ICON: Record<ContactAction['kind'], LucideIcon> = { call: Phone, whatsapp: MessageCircle, email: Mail, website: Globe };

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.block, { backgroundColor: colors.card, borderColor: colors.separator }]}>
      <AppText variant="body" display weight="semibold" color="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.fact}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="small" selectable>{value}</AppText>
    </View>
  );
}

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((x) => (
        <AppText key={x} variant="small">
          {`•  ${x}`}
        </AppText>
      ))}
    </View>
  );
}

export function OrgProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [org, setOrg] = useState<OrgDetail | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [mine, setMine] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportDone, setReportDone] = useState<'ok' | 'fail' | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    void fetchOrg(id).then((r) => (r.ok ? setOrg(r.data) : setFailed(true)));
    void myOrgIds().then((r) => r.ok && setMine(r.data.includes(id)));
  }, [id]);
  useEffect(load, [load]);
  const retry = () => {
    setFailed(false);
    setOrg(undefined);
    load();
  };

  const actions = org ? contactActions(org) : [];
  const open = (a: ContactAction) => void Linking.openURL(a.url).catch(() => undefined);
  const sendReport = async (reason: string) => {
    if (!org) return;
    const r = await reportOrg(org.id, reason, '');
    setReportDone(r.ok ? 'ok' : 'fail');
    setReporting(false);
  };

  return (
    <AppScreen edges={['top', 'bottom']} gap={14}>
      <AppHeader title={t('seva.profile')} />
      {failed ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={retry} />
      ) : org === undefined && id ? (
        <SkeletonLoader height={220} borderRadius={radius.xl} />
      ) : !org ? (
        <EmptyState icon={Building2} title={t('seva.notFound')} body={t('seva.notFoundHint')} />
      ) : (
        <>
          <View style={styles.identity}>
            <Logo org={org} size={84} />
            <AppText variant="title" display color="heading" align="center" accessibilityRole="header">
              {org.name}
            </AppText>
            <View style={styles.tagsCentre}>
              <StatusBadge status={org.status} />
              <StatusPill label={t(`seva.type.${org.orgType}`, { defaultValue: t('seva.type.other') })} tone="primary" dot={false} />
            </View>
            {locationLine(org) !== '' ? (
              <AppText variant="small" color="textSecondary" align="center">
                {locationLine(org)}
              </AppText>
            ) : null}
          </View>

          {actions.length > 0 ? (
            <View style={styles.stack}>
              {actions.map((a, i) => {
                const Icon = ACTION_ICON[a.kind];
                const label = t(`seva.action.${a.kind}`);
                return i === 0 ? (
                  <PrimaryButton key={a.kind} label={label} icon={<Icon size={20} color={colors.onPrimary} />} onPress={() => open(a)} />
                ) : (
                  <SecondaryButton key={a.kind} label={label} icon={<Icon size={20} color={colors.primary} />} onPress={() => open(a)} />
                );
              })}
            </View>
          ) : (
            <AppText variant="small" color="textSecondary">
              {t('seva.noContact')}
            </AppText>
          )}

          {org.description ? (
            <Block title={t('seva.about')}>
              <AppText>{org.description}</AppText>
            </Block>
          ) : null}
          {org.mission ? (
            <Block title={t('seva.mission')}>
              <AppText>{org.mission}</AppText>
            </Block>
          ) : null}
          {org.categories.length > 0 ? (
            <Block title={t('seva.areasOfWork')}>
              <View style={styles.tags}>
                {org.categories.map((c) => (
                  <CategoryTag key={c} id={c} />
                ))}
              </View>
            </Block>
          ) : null}
          {org.services.length > 0 ? (
            <Block title={t('seva.services')}>
              <Bullets items={org.services} />
            </Block>
          ) : null}
          {org.activities.length > 0 ? (
            <Block title={t('seva.activities')}>
              <Bullets items={org.activities} />
            </Block>
          ) : null}
          {org.photos.length > 0 ? (
            <Block title={t('seva.photos')}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
                {org.photos.map((u) => (
                  <Image key={u} source={{ uri: u }} contentFit="cover" style={styles.photo} accessibilityLabel={org.name} />
                ))}
              </ScrollView>
              {org.photoCredits.map((c) => (
                <AppText key={c.url} variant="caption" color="textSecondary" selectable>
                  {t('seva.photoCredit', { credit: c.credit })}
                </AppText>
              ))}
            </Block>
          ) : null}
          {requirementsAreCurrent(org) ? (
            <Block title={t('seva.requirements')}>
              <AppText>{org.requirements}</AppText>
              <AppText variant="caption" color="textSecondary">
                {t('seva.confirmedOn', { date: org.requirementsConfirmedOn })}
              </AppText>
            </Block>
          ) : null}
          {org.helpOptions.length > 0 || org.helpNote ? (
            <Block title={t('seva.howToHelp')}>
              {org.helpOptions.length > 0 ? (
                <View style={styles.tags}>
                  {org.helpOptions.map((h) => (
                    <View key={h} style={[styles.helpTag, { backgroundColor: colors.primarySoft }]}>
                      <Check16 on />
                      <AppText variant="small" weight="semibold" color="primary">
                        {t(`seva.help.${h}`)}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : null}
              {org.helpNote ? <AppText>{org.helpNote}</AppText> : null}
              <AppText variant="caption" color="textSecondary">
                {t('seva.contactDirectly')}
              </AppText>
            </Block>
          ) : null}

          {org.address || org.hours || org.pincode ? (
            <Block title={t('seva.addressAndHours')}>
              <Fact label={t('seva.address')} value={[org.address, org.pincode && !org.address?.includes(org.pincode) ? org.pincode : null].filter(Boolean).join(' - ') || null} />
              <Fact label={t('seva.hours')} value={org.hours} />
            </Block>
          ) : null}
          {org.phone || org.whatsapp || org.email || org.website || Object.keys(org.social).length > 0 ? (
            <Block title={t('seva.contact')}>
              <Fact label={t('seva.phone')} value={org.phone} />
              <Fact label={t('seva.whatsapp')} value={org.whatsapp} />
              <Fact label={t('seva.email')} value={org.email} />
              <Fact label={t('seva.website')} value={org.website} />
              {Object.entries(org.social).map(([k, v]) => (
                <Fact key={k} label={k} value={v} />
              ))}
            </Block>
          ) : null}
          {org.regNumber || org.regAuthority || org.darpanId || org.certifications.length > 0 || org.foundedYear ? (
            <Block title={t('seva.registration')}>
              <Fact label={t('seva.regNumber')} value={org.regNumber} />
              <Fact label={t('seva.regAuthority')} value={org.regAuthority} />
              <Fact label={t('seva.darpan')} value={org.darpanId} />
              <Fact label={t('seva.founded')} value={org.foundedYear ? String(org.foundedYear) : null} />
              {org.certifications.length > 0 ? <Bullets items={org.certifications} /> : null}
            </Block>
          ) : null}

          <View style={[styles.block, { backgroundColor: colors.primarySoft, borderColor: 'transparent' }]}>
            <View style={styles.rowCentre}>
              <ShieldCheck size={18} color={colors.primary} />
              <AppText variant="small" weight="semibold" color="primary">
                {t(`seva.statusTitle.${org.status}`)}
              </AppText>
            </View>
            <AppText variant="small" color="textSecondary">
              {t(`seva.statusBody.${org.status}`)}
            </AppText>
            {org.sources.length > 0 ? (
              <AppText variant="caption" color="textSecondary">
                {t('seva.sources', { list: org.sources.map((s) => s.name).filter(Boolean).join(', ') })}
                {org.sources.some((s) => s.retrieved) ? ` · ${t('seva.retrieved', { date: org.sources.find((s) => s.retrieved)?.retrieved })}` : ''}
              </AppText>
            ) : null}
            {org.logoCredit ? (
              <AppText variant="caption" color="textSecondary" selectable>
                {t('seva.logoCredit', { credit: org.logoCredit })}
              </AppText>
            ) : null}
            {org.webChecked ? (
              <AppText variant="caption" color="textSecondary">
                {t('seva.webChecked', { date: org.webChecked })}
              </AppText>
            ) : null}
            {org.lastChecked ? (
              <AppText variant="caption" color="textSecondary">
                {t('seva.lastChecked', { date: org.lastChecked })}
              </AppText>
            ) : null}
            <AppText variant="caption" color="textSecondary">
              {t('seva.directNote')}
            </AppText>
          </View>

          {mine ? (
            <PrimaryButton label={t('seva.manage')} icon={<Settings2 size={18} color={colors.onPrimary} />} onPress={() => router.push(path('/seva/manage', { id: org.id }))} />
          ) : (
            <SecondaryButton label={t('seva.claim')} onPress={() => router.push(path('/seva/register', { claim: org.id }))} />
          )}
          {reportDone ? (
            <AppText variant="small" color={reportDone === 'ok' ? 'success' : 'error'}>
              {t(reportDone === 'ok' ? 'seva.reportThanks' : 'seva.reportFailed')}
            </AppText>
          ) : (
            <GhostButton label={t('seva.report')} icon={<Flag size={16} color={colors.textSecondary} />} onPress={() => setReporting(true)} />
          )}
          <BottomSheet visible={reporting} onClose={() => setReporting(false)} title={t('seva.report')}>
            <View style={styles.stack}>
              {(['wrong_contact', 'wrong_location', 'not_genuine', 'closed', 'duplicate', 'other'] as const).map((r) => (
                <ListRow key={r} title={t(`seva.reason.${r}`)} onPress={() => void sendReport(r)} />
              ))}
            </View>
          </BottomSheet>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  banner: { minHeight: 130, borderRadius: 20, overflow: 'hidden', justifyContent: 'center' },
  bannerText: { paddingHorizontal: 20, paddingVertical: 16, maxWidth: '70%' },
  fakeSearch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { overflow: 'hidden', width: '48.5%', minHeight: 132, alignItems: 'center', justifyContent: 'center', gap: 4, padding: spacing.sm, borderRadius: 18 },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  seeAll: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 4 },
  stack: { gap: spacing.sm },
  catRow: { gap: spacing.sm, paddingRight: spacing.lg },
  cat: { width: 92, minHeight: 88, borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, justifyContent: 'center' },
  sheetActions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: spacing.sm },
  facetScroll: { maxHeight: 360 },
  identity: { alignItems: 'center', gap: spacing.sm },
  tagsCentre: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'center' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  helpTag: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 12, borderRadius: radius.pill },
  block: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, borderWidth: StyleSheet.hairlineWidth },
  fact: { gap: 1 },
  bullets: { gap: 4 },
  photoRow: { gap: spacing.sm },
  photo: { width: 220, height: 150, borderRadius: radius.lg },
  rowCentre: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
