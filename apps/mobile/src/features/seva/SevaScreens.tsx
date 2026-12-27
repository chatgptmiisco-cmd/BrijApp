import { track } from '@/core/analytics/analytics-runtime';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2, ChevronRight, Flag, Gift, Globe, Mail, MapPin, MessageCircle, Phone, Plus,
  Search, Settings2, SlidersHorizontal, type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { mix, radius, spacing, withAlpha } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { GhostButton, PrimaryButton } from '@/components/Buttons';
import { FilterChips, SearchField } from '@/components/discovery';
import { ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState, ErrorState } from '@/components/States';
import { artwork } from '@/theme/artwork';
import { GOLD_LINE, tileWash } from '@/theme/devotional';
import { useTheme } from '@/theme/ThemeProvider';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { PhotoViewer, creditFor } from './SevaMedia';
import { DonationNoteSheet, useDonationNotes } from './SevaDonations';
import { useMyRequests } from './SevaRequests';
import { formatRupees, totalRupees } from './donations-sql';
import { fetchFacets, fetchOrg, myOrgIds, reportOrg, type Facet } from './seva-api';
import {
  BRIJ_PLACE, CATEGORY_IDS, contactActions, EMPTY_FILTERS, HELP_OPTIONS, locationLine, requirementsAreCurrent,
  activeFilterCount, type ContactAction, type OrgDetail, type SearchFilters,
} from './seva-logic';
import { CATEGORY_ICON, CategoryTag, Logo, OrgCardView, OutlineButton, SevaHeader, StatusBadge, useOrgList } from './seva-ui';

const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);
const cardShadow = { shadowColor: '#30241F', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 } as const;

/* ------------------------------------------------------------------ home */

function Section({ title, allLabel, onAll, children }: { title: string; allLabel?: string; onAll?: () => void; children?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText variant="subtitle" display color="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </AppText>
        {onAll ? (
          <PressableScale onPress={onAll} accessibilityRole="button" accessibilityLabel={`${allLabel}: ${title}`} style={styles.seeAll}>
            <AppText variant="small" weight="medium" color="primary">
              {allLabel}
            </AppText>
            <ChevronRight size={16} color={colors.primary} />
          </PressableScale>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** Brij organisations (three rows) and a button to see them all. Nothing renders unless there are real rows; with none in Brij it falls back to organisations across India. */
function HubOrgs({ go }: { go: (params?: Record<string, string>) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const brijFilters = useMemo<SearchFilters>(() => ({ ...EMPTY_FILTERS, ...BRIJ_PLACE }), []);
  const brij = useOrgList(brijFilters, 3);
  const useAll = !brij.loading && brij.items.length === 0;
  const all = useOrgList(EMPTY_FILTERS, 3, useAll);
  const shown = useAll ? all : brij;
  if (shown.loading) return <SkeletonLoader height={110} borderRadius={radius.xl} />;
  if (shown.items.length === 0) return null;
  return (
    <>
      <Section title={t(useAll ? 'seva.acrossIndia' : 'seva.brijOrgs')} allLabel={t('seva.viewAll')} onAll={() => go(useAll ? {} : { region: 'brij' })}>
        <View style={styles.stack}>
          {shown.items.map((o) => (
            <OrgCardView key={o.id} org={o} onOpen={() => router.push(path('/seva/ngo', { id: o.id }))} />
          ))}
        </View>
      </Section>
      {!useAll ? <OutlineButton label={t('seva.seeAllIn', { place: BRIJ_PLACE.district })} ring="primary" onPress={() => go({ region: 'brij' })} /> : null}
    </>
  );
}

/** Hub row to the person's own donation notes; shows the running total once there is one. */
function MyDonationsRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { list } = useDonationNotes();
  const notes = Array.isArray(list) ? list : [];
  const sub = notes.length > 0 ? `${formatRupees(totalRupees(notes))} · ${t('seva.donationsCount', { count: notes.length })}` : t('seva.donationsRowSub');
  return <CardRow icon={Gift} tone="wash" title={t('seva.donationsRow')} sub={sub} onPress={onPress} />;
}

/** Hub row to the person's own organisation requests; only shown once they have sent one. */
function MyRequestsRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { state } = useMyRequests();
  if (!Array.isArray(state) || state.length === 0) return null;
  const waiting = state.filter((a) => a.status === 'submitted').length;
  const sub = waiting > 0 ? t('seva.requestsWaiting', { count: waiting }) : t('seva.requestsRowSub');
  return <CardRow icon={Building2} tone="soft" title={t('seva.requestsTitle')} sub={sub} onPress={onPress} />;
}

function CardRow({ icon: Icon, tone, title, sub, onPress, circle = true }: { icon: LucideIcon; tone: 'soft' | 'wash'; title: string; sub: string; onPress: () => void; circle?: boolean }) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={[styles.cardRow, tone === 'soft' ? { backgroundColor: colors.card, ...cardShadow } : null]}
    >
      {tone === 'wash' ? <LinearGradient colors={tileWash('blush', colors, isDark, mix)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} /> : null}
      <View style={[circle ? styles.rowCircle : styles.rowCircle, { backgroundColor: tone === 'soft' ? colors.primarySoft : colors.card }]}>
        <Icon size={tone === 'soft' ? 20 : 22} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.flex}>
        <AppText variant="body" weight={tone === 'soft' ? 'medium' : 'bold'} display={tone === 'wash'} color="heading" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {sub}
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.text} />
    </PressableScale>
  );
}

export function SevaHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme } = useTheme();
  const deep = theme.gradients.brand[1];
  const image = artwork('homeHero');

  const go = (params: Record<string, string> = {}) => router.push(path('/seva/ngos', params));

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('modules.seva.name')} subtitle={t('seva.subtitle')} path={t('nav.home')} trailing={<GuideHelpButton tourId="seva" />} />
      <GuideOffer tourId="seva" />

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
          <View style={styles.rule}>
            <View style={[styles.ruleLine, { backgroundColor: GOLD_LINE }]} />
            <View style={[styles.ruleDiamond, { backgroundColor: GOLD_LINE }]} />
            <View style={[styles.ruleLine, { backgroundColor: GOLD_LINE }]} />
          </View>
          <AppText variant="small" display color="onHero">
            {t('seva.quoteSub')}
          </AppText>
        </View>
      </View>

      <MyRequestsRow onPress={() => router.push(path('/seva/requests'))} />
      <TourTarget id="seva.donations">
        <MyDonationsRow onPress={() => router.push(path('/seva/donations'))} />
      </TourTarget>

      <TourTarget id="seva.search">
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
      </TourTarget>

      <CardRow icon={MapPin} tone="soft" title={t('seva.chooseLocation')} sub={t('seva.chooseLocationHint')} onPress={() => go({ filters: '1' })} />

      <TourTarget id="seva.categories">
      <Section title={t('seva.categories')} allLabel={t('seva.seeAll')} onAll={() => go()}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          {CATEGORY_IDS.map((c) => {
            const Icon = CATEGORY_ICON[c] ?? Building2;
            return (
              <PressableScale key={c} onPress={() => go({ cat: c })} accessibilityRole="button" accessibilityLabel={t(`seva.cat.${c}`)} style={styles.cat}>
                <View style={[styles.catCircle, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon size={26} color={theme.colors.primary} strokeWidth={2} />
                </View>
                <AppText variant="caption" align="center" numberOfLines={2} maxScale={1.2}>
                  {t(`seva.cat.${c}`)}
                </AppText>
              </PressableScale>
            );
          })}
        </ScrollView>
      </Section>
      </TourTarget>

      <HubOrgs go={go} />

      <TourTarget id="seva.register">
        <CardRow icon={Plus} tone="wash" title={t('seva.registerTitle')} sub={t('seva.registerSub')} onPress={() => router.push(path('/seva/register'))} />
      </TourTarget>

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

export function FilterSheet({ visible, onClose, filters, onChange }: { visible: boolean; onClose: () => void; filters: SearchFilters; onChange: (f: SearchFilters) => void }) {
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


function FilterPill({ label, on, onPress, icon: Icon }: { label: string; on: boolean; onPress: () => void; icon?: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, { backgroundColor: on ? colors.primary : colors.accentSoft }]}>
      {Icon ? <Icon size={16} color={on ? colors.onPrimary : colors.text} strokeWidth={2} /> : null}
      <AppText variant="small" weight="medium" color={on ? 'onPrimary' : 'text'} maxScale={1.3}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export function OrgListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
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

  const inBrij = filters.state === BRIJ_PLACE.state && filters.district === BRIJ_PLACE.district;
  const n = activeFilterCount(filters);
  const place = [filters.state, filters.district, filters.city].filter(Boolean).join(', ');
  const count = list.done ? t('seva.orgCount', { count: list.items.length }) : t('seva.orgCountMore', { count: list.items.length });

  return (
    <AppScreen edges={['top', 'bottom']} gap={12} onRefresh={list.reload} refreshing={list.loading} stickyFirst>
      <SevaHeader title={t('seva.explore')} path={t('modules.seva.name')} />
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
        <FilterPill icon={SlidersHorizontal} label={n > 0 ? `${t('seva.filters')} (${n})` : t('seva.filters')} on={n > 0} onPress={() => setSheet(true)} />
        <FilterPill
          label={t('seva.brijOnly')}
          on={inBrij}
          onPress={() => setFilters(inBrij ? { ...filters, state: null, district: null, city: null } : { ...filters, ...BRIJ_PLACE, city: null })}
        />
        {filters.help ? <FilterPill label={t(`seva.help.${filters.help}`)} on onPress={() => setFilters({ ...filters, help: null })} /> : null}
      </View>
      {!list.loading && !list.error && list.items.length > 0 ? (
        <View style={styles.countRow}>
          <MapPin size={14} color={colors.textSecondary} />
          <AppText variant="small" color="textSecondary" style={styles.flex}>
            {place ? `${place} · ${count}` : count}
          </AppText>
        </View>
      ) : null}

      {list.loading ? (
        <View style={styles.stack}>
          <SkeletonLoader height={96} borderRadius={17} />
          <SkeletonLoader height={96} borderRadius={17} />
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
          {!list.done ? <OutlineButton label={t('seva.showMore')} ring="primary" onPress={list.loadMore} /> : null}
        </View>
      )}
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={setFilters} />
    </AppScreen>
  );
}

/* ------------------------------------------------------------------ profile */

const ACTION_ICON: Record<ContactAction['kind'], LucideIcon> = { call: Phone, whatsapp: MessageCircle, email: Mail, website: Globe };

function Heading({ title }: { title: string }) {
  return (
    <AppText variant="body" display weight="bold" color="heading" accessibilityRole="header" style={styles.heading}>
      {title}
    </AppText>
  );
}

export function Bullets({ items }: { items: readonly string[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bullets}>
      {items.map((x) => (
        <View key={x} style={styles.bullet}>
          <View style={[styles.dot, { backgroundColor: colors.primary }]} />
          <AppText variant="small" style={styles.flex}>
            {x}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export function InfoRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | null | undefined }) {
  const { colors } = useTheme();
  if (!value) return null;
  return (
    <View style={[styles.infoRow, { borderTopColor: colors.separator }]}>
      <View style={[styles.infoIcon, { backgroundColor: colors.primarySoft }]}>
        <Icon size={17} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.flex}>
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
        <AppText variant="small" selectable style={styles.infoValue}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

export function InfoCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[styles.infoCard, { backgroundColor: colors.card }, cardShadow, style]}>{children}</View>;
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
  const [viewing, setViewing] = useState<string | null>(null);
  const [noting, setNoting] = useState(false);
  const [noteRound, setNoteRound] = useState(0);
  const [noted, setNoted] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    void fetchOrg(id).then((r) => (r.ok ? setOrg(r.data) : setFailed(true)));
    void myOrgIds().then((r) => r.ok && setMine(r.data.includes(id)));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (id) track('seva_org_view', { org_id: id });
  }, [id]);
  const retry = () => {
    setFailed(false);
    setOrg(undefined);
    load();
  };

  const actions = org ? contactActions(org) : [];
  const open = (a: ContactAction) => {
    track('seva_contact', { channel: a.kind });
    void Linking.openURL(a.url).catch(() => undefined);
  };
  const sendReport = async (reason: string) => {
    if (!org) return;
    const r = await reportOrg(org.id, reason, '');
    setReportDone(r.ok ? 'ok' : 'fail');
    setReporting(false);
  };
  const does = org ? [...org.services, ...org.activities.filter((a) => !org.services.includes(a))] : [];
  const address = org ? [org.address, org.pincode && !org.address?.includes(org.pincode) ? org.pincode : null].filter(Boolean).join(' - ') || null : null;

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('seva.profile')} />
      {failed ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={retry} />
      ) : org === undefined && id ? (
        <SkeletonLoader height={220} borderRadius={radius.xl} />
      ) : !org ? (
        <EmptyState icon={Building2} title={t('seva.notFound')} body={t('seva.notFoundHint')} />
      ) : (
        <>
          <View style={styles.identity}>
            <Logo org={org} size={72} />
            <View style={styles.flex}>
              <AppText variant="title" display color="heading" accessibilityRole="header">
                {org.name}
              </AppText>
              {locationLine(org) !== '' ? (
                <View style={styles.identityPlace}>
                  <MapPin size={14} color={colors.textSecondary} />
                  <AppText variant="small" color="textSecondary" style={styles.flex}>
                    {locationLine(org)}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.tags}>
            <StatusBadge status={org.status} />
            {org.categories.map((c, i) => (
              <CategoryTag key={c} id={c} strong={i === 0} />
            ))}
          </View>

          {actions.length > 0 ? (
            <View style={styles.actionRow}>
              {actions.map((a, i) => {
                const Icon = ACTION_ICON[a.kind];
                const label = t(`seva.actionShort.${a.kind}`);
                return i === 0 ? (
                  <PrimaryButton key={a.kind} size="sm" label={label} icon={<Icon size={18} color={colors.onPrimary} />} onPress={() => open(a)} style={styles.actionBtn} />
                ) : (
                  <OutlineButton key={a.kind} label={label} icon={<Icon size={18} color={colors.primary} />} onPress={() => open(a)} style={styles.actionBtn} />
                );
              })}
            </View>
          ) : (
            <AppText variant="small" color="textSecondary">
              {t('seva.noContact')}
            </AppText>
          )}

          {org.photos.length > 0 ? (
            <View style={styles.gallery}>
              <Section title={t('seva.media')} allLabel={t('seva.seeAll')} onAll={() => router.push(path('/seva/media', { id: org.id }))}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
                  {org.photos.map((u, i) => (
                    <PressableScale key={u} onPress={() => setViewing(u)} accessibilityRole="button" accessibilityLabel={t('seva.mediaPhoto', { n: i + 1 })}>
                      <Image source={{ uri: u }} contentFit="cover" style={[styles.photo, { backgroundColor: colors.accentSoft }]} accessible={false} />
                    </PressableScale>
                  ))}
                </ScrollView>
              </Section>
              <AppText variant="caption" color="textSecondary">
                {t('seva.mediaNote')}
              </AppText>
              <PhotoViewer url={viewing} credit={viewing ? creditFor(org, viewing) : null} name={org.name} onClose={() => setViewing(null)} />
            </View>
          ) : null}

          {org.description || org.mission ? (
            <>
              <Heading title={t('seva.about')} />
              {org.description ? <AppText>{org.description}</AppText> : null}
              {org.mission ? <AppText>{org.mission}</AppText> : null}
            </>
          ) : null}
          {does.length > 0 ? (
            <>
              <Heading title={t('seva.whatTheyDo')} />
              <Bullets items={does} />
            </>
          ) : null}
          {org.helpOptions.length > 0 || org.helpNote ? (
            <>
              <Heading title={t('seva.waysToHelp')} />
              {org.helpOptions.length > 0 ? (
                <View style={styles.tags}>
                  {org.helpOptions.map((h) => (
                    <View key={h} style={[styles.helpTag, { backgroundColor: colors.primarySoft }]}>
                      <AppText variant="caption" weight="medium" color="primary" maxScale={1.3}>
                        {t(`seva.helpChip.${h}`)}
                      </AppText>
                    </View>
                  ))}
                </View>
              ) : null}
              {org.helpNote ? <AppText variant="small">{org.helpNote}</AppText> : null}
              <AppText variant="small">{t('seva.contactDirectly')}</AppText>
            </>
          ) : null}
          {org.helpOptions.includes('donate') ? (
            <>
              <Heading title={t('seva.giveTitle')} />
              <AppText>{t('seva.giveBody')}</AppText>
              {actions.length === 0 ? (
                <AppText variant="small" color="textSecondary">
                  {t('seva.giveNoContact')}
                </AppText>
              ) : null}
              <OutlineButton label={t('seva.giveNoted')} icon={<Gift size={18} color={colors.primary} />} onPress={() => { setNoted(false); setNoteRound((n) => n + 1); setNoting(true); }} />
              {noted ? (
                <AppText variant="small" color="success" accessibilityLiveRegion="polite">
                  {t('seva.giveSaved')}
                </AppText>
              ) : null}
              <DonationNoteSheet
                key={noteRound}
                visible={noting}
                org={{ id: org.id, name: org.name }}
                onClose={() => setNoting(false)}
                onSaved={() => { setNoting(false); setNoted(true); }}
              />
            </>
          ) : null}
          {requirementsAreCurrent(org) ? (
            <>
              <Heading title={t('seva.requirements')} />
              <AppText>{org.requirements}</AppText>
              <AppText variant="caption" color="textSecondary">
                {t('seva.confirmedOn', { date: org.requirementsConfirmedOn })}
              </AppText>
            </>
          ) : null}

          {address || org.hours || org.phone || org.whatsapp || org.email || org.website || Object.keys(org.social).length > 0 ? (
            <>
              <Heading title={t('seva.contactAndAddress')} />
              <InfoCard>
                <InfoRow icon={MapPin} label={t('seva.address')} value={address} />
                <InfoRow icon={Phone} label={t('seva.phone')} value={org.phone} />
                <InfoRow icon={MessageCircle} label={t('seva.whatsapp')} value={org.whatsapp} />
                <InfoRow icon={Mail} label={t('seva.email')} value={org.email} />
                <InfoRow icon={Globe} label={t('seva.website')} value={org.website} />
                <InfoRow icon={Search} label={t('seva.hours')} value={org.hours} />
                {Object.entries(org.social).map(([k, v]) => (
                  <InfoRow key={k} icon={Globe} label={k} value={v} />
                ))}
              </InfoCard>
            </>
          ) : null}
          {org.regNumber || org.regAuthority || org.darpanId || org.certifications.length > 0 || org.foundedYear ? (
            <>
              <Heading title={t('seva.registration')} />
              <InfoCard>
                <InfoRow icon={Building2} label={t('seva.regNumber')} value={org.regNumber} />
                <InfoRow icon={Building2} label={t('seva.regAuthority')} value={org.regAuthority} />
                <InfoRow icon={Building2} label={t('seva.darpan')} value={org.darpanId} />
                <InfoRow icon={Building2} label={t('seva.founded')} value={org.foundedYear ? String(org.foundedYear) : null} />
              </InfoCard>
              {org.certifications.length > 0 ? <Bullets items={org.certifications} /> : null}
            </>
          ) : null}

          <View style={[styles.note, { backgroundColor: colors.accentSoft }]}>
            <AppText variant="small" color="textSecondary">
              {org.webChecked ? t('seva.webChecked', { date: org.webChecked }) : t(`seva.statusBody.${org.status}`)}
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
            {org.lastChecked ? (
              <AppText variant="caption" color="textSecondary">
                {t('seva.lastChecked', { date: org.lastChecked })}
              </AppText>
            ) : null}
          </View>

          <View style={styles.actionRow}>
            {mine ? (
              <PrimaryButton size="sm" label={t('seva.manage')} icon={<Settings2 size={16} color={colors.onPrimary} />} onPress={() => router.push(path('/seva/manage', { id: org.id }))} style={styles.actionBtn} />
            ) : (
              <OutlineButton label={t('seva.claim')} height={44} onPress={() => router.push(path('/seva/register', { claim: org.id }))} style={styles.actionBtn} />
            )}
            <OutlineButton label={t('seva.reportShort')} tone="muted" height={44} icon={<Flag size={16} color={colors.textSecondary} />} onPress={() => setReporting(true)} style={styles.actionBtn} />
          </View>
          {reportDone ? (
            <AppText variant="small" color={reportDone === 'ok' ? 'success' : 'error'}>
              {t(reportDone === 'ok' ? 'seva.reportThanks' : 'seva.reportFailed')}
            </AppText>
          ) : null}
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
  banner: { height: 150, borderRadius: 20, overflow: 'hidden', justifyContent: 'center' },
  bannerText: { paddingHorizontal: 20, maxWidth: '64%' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 4, width: 130, marginVertical: 7 },
  ruleLine: { flex: 1, height: 1 },
  ruleDiamond: { width: 6, height: 6, transform: [{ rotate: '45deg' }] },
  fakeSearch: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 17 },
  rowCircle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 4 },
  stack: { gap: spacing.sm },
  catRow: { gap: 10, paddingRight: spacing.lg },
  cat: { width: 76, alignItems: 'center', gap: 6 },
  catCircle: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill },
  sheetActions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: spacing.sm },
  facetScroll: { maxHeight: 360 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  identityPlace: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1 },
  gallery: { gap: 10 },
  photoRow: { gap: 10, paddingBottom: 2 },
  photo: { width: 236, height: 160, borderRadius: 16 },
  heading: { marginTop: 6, fontSize: 18 },
  bullets: { gap: 9 },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  helpTag: { minHeight: 26, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center' },
  infoCard: { borderRadius: 17, paddingHorizontal: 14, paddingVertical: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  infoIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  infoValue: { marginTop: 1 },
  note: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 4 },
});
