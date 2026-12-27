import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2, ChevronLeft, ChevronRight, Flag, Gift, Globe, HandHeart, Mail, MapPin, MessageCircle, Phone, Plus, Search, Settings2,
  ShieldCheck, SlidersHorizontal, Trash2, type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { track as analytics } from '@/core/analytics/analytics-runtime';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { ListRow } from '@/components/ListGroup';
import { SkeletonLoader } from '@/components/Progress';
import { StatusPill, type PillTone } from '@/components/StatusPill';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { artwork } from '@/theme/artwork';
import { useTheme } from '@/theme/ThemeProvider';
import { webArtAny, HERO_NAMES } from '@/web/artwork';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebHero } from '@/web/ui/WebHero';
import { WebPage, useGutter } from '@/web/ui/WebPage';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { WebTable } from '@/web/ui/WebTable';
import { CONTENT_MAX, useBreakpoint } from '@/web/ui/breakpoints';
import { screenPadding } from '@mera-braj/design-tokens';
import { track } from '@/web/ui/tracking';
import { DonationNoteSheet, useDonationNotes } from './SevaDonations';
import { PhotoViewer, creditFor } from './SevaMedia';
import { useMyRequests } from './SevaRequests';
import { Bullets, FilterSheet, InfoCard, InfoRow } from './SevaScreens';
import { formatRupees, totalRupees, type DonationNote } from './donations-sql';
import { fetchOrg, myOrgIds, reportOrg, type MyApplication } from './seva-api';
import {
  BRIJ_PLACE, CATEGORY_IDS, contactActions, EMPTY_FILTERS, HELP_OPTIONS, locationLine, requirementsAreCurrent, activeFilterCount,
  type ContactAction, type OrgDetail, type SearchFilters,
} from './seva-logic';
import { CATEGORY_ICON, CategoryTag, Logo, OrgCardView, StatusBadge, useOrgList } from './seva-ui';

const LOCALE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', gu: 'gu-IN', hinglish: 'en-IN' };
/** One date format for every Seva web screen, in the app language. Plain YYYY-MM-DD dates are read as calendar days (no time zone shift). */
function fmtDate(iso: string, language: string): string {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const d = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE[language] ?? 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);
const ring = (colors: { accent: string }, on: boolean) => (on ? ({ outline: `2px solid ${colors.accent}`, outlineOffset: 2 } as never) : null);
const ACTION_ICON: Record<ContactAction['kind'], LucideIcon> = { call: Phone, whatsapp: MessageCircle, email: Mail, website: Globe };

/* ------------------------------------------------------------------ shared pieces */

function Chip({ label, on, onPress, icon: Icon }: { label: string; on: boolean; onPress: () => void; icon?: LucideIcon }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ hovered, focused }) => [styles.chip, { backgroundColor: on ? colors.primary : hovered ? colors.accentSoft : colors.primarySoft }, ring(colors, focused)]}
    >
      {Icon ? <Icon size={16} color={on ? colors.onPrimary : colors.primary} /> : null}
      <AppText variant="small" weight="semibold" style={{ color: on ? colors.onPrimary : colors.primary }}>
        {label}
      </AppText>
    </WebPressable>
  );
}

function OutlineLink({ label, icon: Icon, onPress, muted }: { label: string; icon?: LucideIcon; onPress: () => void; muted?: boolean }) {
  const { colors } = useTheme();
  const tone = muted ? colors.textSecondary : colors.primary;
  return (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered, focused }) => [styles.outline, { borderColor: muted ? colors.border : colors.primary, backgroundColor: hovered ? colors.primarySoft : 'transparent' }, ring(colors, focused)]}
    >
      {Icon ? <Icon size={17} color={tone} /> : null}
      <AppText variant="small" weight="semibold" style={{ color: tone }} numberOfLines={2}>
        {label}
      </AppText>
    </WebPressable>
  );
}

/** Page heading for the inner Seva pages: back link, kicker, serif title, optional subtitle and a right-hand action. */
function PageHead({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: { label: string; to: string }; action?: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={styles.head}>
      <WebPressable
        accessibilityRole="link"
        accessibilityLabel={back?.label ?? t('common.back')}
        onPress={() => (back ? router.push(back.to as never) : router.canGoBack() ? router.back() : router.replace('/seva' as never))}
        style={({ hovered, focused }) => [styles.back, hovered && { backgroundColor: colors.primarySoft }, ring(colors, focused)]}
      >
        <ChevronLeft size={16} color={colors.primary} />
        <AppText variant="small" weight="semibold" color="primary">
          {back?.label ?? t('common.back')}
        </AppText>
      </WebPressable>
      <View style={styles.headRow}>
        <View style={styles.grow}>
          <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2) }}>
            {t('modules.seva.name').toUpperCase()}
          </AppText>
          <AppText display variant="display" color="heading" accessibilityRole="header">
            {title}
          </AppText>
          {subtitle ? (
            <AppText color="textSecondary" serif>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {action}
      </View>
    </View>
  );
}

function SummaryRow({ icon: Icon, title, sub, onPress }: { icon: LucideIcon; title: string; sub: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${sub}`}
      onPress={onPress}
      style={({ hovered, focused }) => [styles.summary, { backgroundColor: hovered ? colors.accentSoft : colors.primarySoft }, ring(colors, focused)]}
    >
      <View style={[styles.disc, { backgroundColor: colors.card }]}>
        <Icon size={20} color={colors.primary} />
      </View>
      <View style={styles.grow}>
        <AppText weight="bold" color="heading" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {sub}
        </AppText>
      </View>
      <ChevronRight size={18} color={colors.primary} />
    </WebPressable>
  );
}

function ListState({ error, onRetry }: { error: 'network' | 'unavailable'; onRetry: () => void }) {
  const { t } = useTranslation();
  return <WebEmpty icon={Building2} title={t(error === 'unavailable' ? 'seva.unavailable' : 'seva.error')} body={t('seva.errorHint')} actionLabel={t('common.retry')} onAction={onRetry} />;
}

/* ------------------------------------------------------------------ hub */

function BrijOrgs({ go }: { go: (params?: Record<string, string>) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { columns } = useBreakpoint();
  const brijFilters = useMemo<SearchFilters>(() => ({ ...EMPTY_FILTERS, ...BRIJ_PLACE }), []);
  const brij = useOrgList(brijFilters, 4);
  const useAll = !brij.loading && brij.items.length === 0;
  const all = useOrgList(EMPTY_FILTERS, 4, useAll);
  const shown = useAll ? all : brij;
  if (shown.loading) {
    return (
      <Grid columns={Math.min(columns, 2)} gap={16}>
        <SkeletonLoader height={110} borderRadius={20} />
        <SkeletonLoader height={110} borderRadius={20} />
      </Grid>
    );
  }
  if (shown.error) return <ListState error={shown.error} onRetry={shown.reload} />;
  if (shown.items.length === 0) return null;
  return (
    <View style={styles.stack}>
      <SectionHead
        kicker={t('modules.seva.name')}
        title={t(useAll ? 'seva.acrossIndia' : 'seva.brijOrgs')}
        action={t('seva.viewAll')}
        onAction={() => go(useAll ? {} : { region: 'brij' })}
      />
      <Grid columns={Math.min(columns, 2)} gap={16}>
        {shown.items.map((o) => (
          <OrgCardView wrapPlace key={o.id} org={o} onOpen={() => router.push(path('/seva/ngo', { id: o.id }))} />
        ))}
      </Grid>
    </View>
  );
}

function YourSeva() {
  const { t } = useTranslation();
  const router = useRouter();
  const { list } = useDonationNotes();
  const { state } = useMyRequests();
  const notes = Array.isArray(list) ? list : [];
  const donationSub = notes.length > 0 ? `${formatRupees(totalRupees(notes))} · ${t('seva.donationsCount', { count: notes.length })}` : t('seva.donationsRowSub');
  const requests = Array.isArray(state) ? state : [];
  const waiting = requests.filter((a) => a.status === 'submitted').length;
  return (
    <Panel padding={20} style={styles.stack}>
      <AppText variant="subtitle" display color="heading" accessibilityRole="header">
        {t('web.seva.yours')}
      </AppText>
      <SummaryRow icon={Gift} title={t('seva.donationsRow')} sub={donationSub} onPress={() => router.push(path('/seva/donations'))} />
      {requests.length > 0 ? (
        <SummaryRow icon={Building2} title={t('seva.requestsTitle')} sub={waiting > 0 ? t('seva.requestsWaiting', { count: waiting }) : t('seva.requestsRowSub')} onPress={() => router.push(path('/seva/requests'))} />
      ) : null}
      <SummaryRow icon={Plus} title={t('seva.registerTitle')} sub={t('seva.registerSub')} onPress={() => router.push(path('/seva/register'))} />
    </Panel>
  );
}

/** Browser Seva hub: hero, causes grid, Brij organisations and a "Your Seva" side panel. */
export function SevaWebHub() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const go = (params: Record<string, string> = {}) => router.push(path('/seva/ngos', params));
  const image = webArtAny(HERO_NAMES.home) ?? artwork('homeHero');

  return (
    <WebPage>
      <WebHero
        image={image}
        kicker={t('modules.seva.name')}
        title={t('seva.quote')}
        body={t('seva.quoteSub')}
        minHeight={isMobile ? 360 : 400}
        actions={
          <>
            <WebButton kind="gold" icon={Search} label={t('seva.searchPlaceholder')} onPress={() => go()} />
            <WebButton kind="glass" icon={MapPin} label={t('seva.chooseLocation')} onPress={() => go({ filters: '1' })} />
          </>
        }
      />
      <View style={[styles.layout, isWide ? { flexDirection: 'row' } : null]}>
        <View style={styles.main}>
          <BrijOrgs go={go} />
          <View style={styles.stack}>
            <SectionHead kicker={t('web.seva.causes')} title={t('seva.categories')} action={t('seva.seeAll')} onAction={() => go()} />
            <Grid columns={isMobile ? 2 : isWide ? 3 : 2} gap={14}>
              {CATEGORY_IDS.map((c) => {
                const Icon = CATEGORY_ICON[c] ?? Building2;
                return (
                  <WebPressable
                    key={c}
                    accessibilityRole="link"
                    accessibilityLabel={t(`seva.cat.${c}`)}
                    onPress={() => go({ cat: c })}
                    style={({ hovered, focused }) => [styles.cause, { backgroundColor: hovered ? colors.accentSoft : colors.card, borderColor: colors.separator }, ring(colors, focused)]}
                  >
                    <View style={[styles.disc, { backgroundColor: colors.primarySoft }]}>
                      <Icon size={22} color={colors.primary} />
                    </View>
                    <AppText weight="semibold" color="heading" numberOfLines={2} style={styles.grow}>
                      {t(`seva.cat.${c}`)}
                    </AppText>
                  </WebPressable>
                );
              })}
            </Grid>
          </View>
        </View>
        <View style={[styles.side, isWide ? { width: 360 } : null]}>
          <YourSeva />
          <AppText variant="caption" color="textSecondary">
            {t('seva.directNote')}
          </AppText>
        </View>
      </View>
    </WebPage>
  );
}

/* ------------------------------------------------------------------ directory */

/** Browser organisation directory: filter sidebar and a card grid. Same filters, paging and parameters as the phone list. */
export function SevaWebDirectory() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide, isMobile, isTablet } = useBreakpoint();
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
  const cols = isMobile ? 1 : isTablet ? 1 : 2;

  const sidebar = (
    <Panel padding={20} style={[styles.stack, isWide ? { width: 300 } : { width: '100%' }]}>
      <AppText variant="subtitle" display color="heading" accessibilityRole="header">
        {t('seva.filters')}
      </AppText>
      <View style={[styles.search, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Search size={18} color={colors.primary} />
        <TextInput
          value={filters.q}
          onChangeText={(q) => setFilters({ ...filters, q })}
          placeholder={t('seva.searchPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('seva.searchPlaceholder')}
          style={[styles.input, { color: colors.text }, { outlineStyle: 'none' } as never]}
        />
      </View>
      <AppText variant="small" weight="semibold" color="textSecondary">
        {t('seva.categories')}
      </AppText>
      <View role="group" aria-label={t('seva.categories')} style={styles.wrap}>
        <Chip label={t('seva.all')} on={filters.category === null} onPress={() => setFilters({ ...filters, category: null })} />
        {CATEGORY_IDS.map((c) => (
          <Chip key={c} label={t(`seva.cat.${c}`)} on={filters.category === c} onPress={() => setFilters({ ...filters, category: filters.category === c ? null : c })} />
        ))}
      </View>
      <AppText variant="small" weight="semibold" color="textSecondary">
        {t('web.seva.place')}
      </AppText>
      <View style={styles.wrap}>
        <Chip
          label={t('seva.brijOnly')}
          on={inBrij}
          onPress={() => setFilters(inBrij ? { ...filters, state: null, district: null, city: null } : { ...filters, ...BRIJ_PLACE, city: null })}
        />
        <Chip icon={SlidersHorizontal} label={n > 0 ? `${t('seva.filters')} (${n})` : t('seva.filters')} on={n > 0} onPress={() => setSheet(true)} />
      </View>
      {n > 0 || filters.q !== '' || filters.category ? <OutlineLink label={t('seva.clear')} onPress={() => setFilters(EMPTY_FILTERS)} muted /> : null}
    </Panel>
  );

  return (
    <WebPage>
      <PageHead title={t('seva.explore')} subtitle={filters.help ? t(`seva.helpIntro.${filters.help}`) : t('web.seva.directoryLead')} back={{ label: t('modules.seva.name'), to: '/seva' }} />
      <View style={[styles.layout, isWide ? { flexDirection: 'row' } : null]}>
        {sidebar}
        <View style={styles.main}>
          {filters.help ? (
            <View style={styles.wrap}>
              <Chip label={t(`seva.help.${filters.help}`)} on onPress={() => setFilters({ ...filters, help: null })} />
            </View>
          ) : null}
          {!list.loading && !list.error && list.items.length > 0 ? (
            <View style={styles.countRow} accessibilityLiveRegion="polite">
              <MapPin size={14} color={colors.textSecondary} />
              <AppText variant="small" color="textSecondary">
                {place ? `${place} · ${count}` : count}
              </AppText>
            </View>
          ) : null}
          {list.loading ? (
            <Grid columns={cols} gap={16}>
              <SkeletonLoader height={110} borderRadius={20} />
              <SkeletonLoader height={110} borderRadius={20} />
            </Grid>
          ) : list.error ? (
            <ListState error={list.error} onRetry={list.reload} />
          ) : list.items.length === 0 ? (
            <WebEmpty icon={Building2} title={t('seva.noResults')} body={t('seva.noResultsHint')} actionLabel={t('seva.clear')} onAction={() => setFilters(EMPTY_FILTERS)} />
          ) : (
            <>
              <Grid columns={cols} gap={16}>
                {list.items.map((o) => (
                  <OrgCardView wrapPlace key={o.id} org={o} onOpen={() => router.push(path('/seva/ngo', { id: o.id }))} />
                ))}
              </Grid>
              {!list.done ? <WebButton kind="quiet" label={t('seva.showMore')} onPress={list.loadMore} disabled={list.loadingMore} /> : null}
            </>
          )}
        </View>
      </View>
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={setFilters} />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ organisation profile */

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel padding={24} style={styles.stack}>
      <AppText variant="subtitle" display color="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </Panel>
  );
}

/** Browser organisation page: identity header, then about / ways to help / requirements beside contact, registration and listing panels. */
export function SevaWebProfile() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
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
    if (id) analytics('seva_org_view', { org_id: id });
  }, [id]);
  const retry = () => {
    setFailed(false);
    setOrg(undefined);
    load();
  };
  const actions = org ? contactActions(org) : [];
  const open = (a: ContactAction) => {
    analytics('seva_contact', { channel: a.kind });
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
    <WebPage>
      <PageHead title={org ? org.name : t('seva.profile')} back={{ label: t('seva.explore'), to: '/seva/ngos' }} />
      {failed ? (
        <WebEmpty icon={Building2} title={t('seva.error')} body={t('seva.errorHint')} actionLabel={t('common.retry')} onAction={retry} />
      ) : org === undefined && id ? (
        <SkeletonLoader height={260} borderRadius={28} />
      ) : !org ? (
        <WebEmpty icon={Building2} title={t('seva.notFound')} body={t('seva.notFoundHint')} actionLabel={t('seva.explore')} onAction={() => router.push('/seva/ngos' as never)} />
      ) : (
        <>
          <Panel padding={isMobile ? 20 : 28} style={styles.identity}>
            <Logo org={org} size={isMobile ? 64 : 88} />
            <View style={styles.grow}>
              {locationLine(org) !== '' ? (
                <View style={styles.countRow}>
                  <MapPin size={15} color={colors.textSecondary} />
                  <AppText color="textSecondary" style={styles.grow}>{locationLine(org)}</AppText>
                </View>
              ) : null}
              <View style={styles.wrap}>
                <StatusBadge status={org.status} />
                {org.categories.map((c, i) => (
                  <CategoryTag key={c} id={c} strong={i === 0} />
                ))}
              </View>
            </View>
            {actions.length > 0 ? (
              <View style={[styles.wrap, styles.contactRow, isMobile && { width: '100%' }]}>
                {actions.map((a, i) => {
                  const label = t(`seva.actionShort.${a.kind}`);
                  return i === 0 ? (
                    <WebButton key={a.kind} icon={ACTION_ICON[a.kind]} label={label} onPress={() => open(a)} />
                  ) : (
                    <WebButton key={a.kind} kind="quiet" icon={ACTION_ICON[a.kind]} label={label} onPress={() => open(a)} />
                  );
                })}
              </View>
            ) : (
              <AppText variant="small" color="textSecondary">
                {t('seva.noContact')}
              </AppText>
            )}
          </Panel>

          <View style={[styles.layout, isWide ? { flexDirection: 'row' } : null]}>
            <View style={styles.main}>
              {org.photos.length > 0 ? (
                <View style={styles.stack}>
                  <SectionHead title={t('seva.media')} subtitle={t('web.seva.photosCount', { count: org.photos.length })} action={t('seva.seeAll')} onAction={() => router.push(path('/seva/media', { id: org.id }))} />
                  <View style={styles.photoRow}>
                    {org.photos.slice(0, 6).map((u, i) => (
                      <WebPressable
                        key={u}
                        accessibilityRole="button"
                        accessibilityLabel={t('seva.mediaPhoto', { n: i + 1 })}
                        onPress={() => setViewing(u)}
                        style={({ hovered, focused }) => [styles.photo, { backgroundColor: colors.accentSoft, opacity: hovered ? 0.88 : 1 }, ring(colors, focused)]}
                      >
                        <Image source={{ uri: u }} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />
                      </WebPressable>
                    ))}
                  </View>
                  <AppText variant="caption" color="textSecondary">
                    {t('seva.mediaNote')}
                  </AppText>
                  <PhotoViewer url={viewing} credit={viewing ? creditFor(org, viewing) : null} name={org.name} onClose={() => setViewing(null)} />
                </View>
              ) : null}
              {org.description || org.mission ? (
                <Block title={t('seva.about')}>
                  {org.description ? <AppText>{org.description}</AppText> : null}
                  {org.mission ? <AppText>{org.mission}</AppText> : null}
                </Block>
              ) : null}
              {does.length > 0 ? (
                <Block title={t('seva.whatTheyDo')}>
                  <Bullets items={does} />
                </Block>
              ) : null}
              {org.helpOptions.length > 0 || org.helpNote ? (
                <Block title={t('seva.waysToHelp')}>
                  {org.helpOptions.length > 0 ? (
                    <View style={styles.wrap}>
                      {org.helpOptions.map((h) => (
                        <View key={h} style={[styles.helpTag, { backgroundColor: colors.primarySoft }]}>
                          <AppText variant="caption" weight="medium" color="primary">
                            {t(`seva.helpChip.${h}`)}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {org.helpNote ? <AppText variant="small">{org.helpNote}</AppText> : null}
                  <AppText variant="small" color="textSecondary">
                    {t('seva.contactDirectly')}
                  </AppText>
                </Block>
              ) : null}
              {org.helpOptions.includes('donate') ? (
                <Block title={t('seva.giveTitle')}>
                  <AppText>{t('seva.giveBody')}</AppText>
                  {actions.length === 0 ? (
                    <AppText variant="small" color="textSecondary">
                      {t('seva.giveNoContact')}
                    </AppText>
                  ) : null}
                  <View style={styles.wrap}>
                    <OutlineLink
                      label={t('seva.giveNoted')}
                      icon={Gift}
                      onPress={() => {
                        setNoted(false);
                        setNoteRound((x) => x + 1);
                        setNoting(true);
                      }}
                    />
                  </View>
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
                    onSaved={() => {
                      setNoting(false);
                      setNoted(true);
                    }}
                  />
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
            </View>

            <View style={[styles.side, isWide ? { width: 380 } : null]}>
              {address || org.hours || org.phone || org.whatsapp || org.email || org.website || Object.keys(org.social).length > 0 ? (
                <Block title={t('seva.contactAndAddress')}>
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
                </Block>
              ) : null}
              {org.regNumber || org.regAuthority || org.darpanId || org.certifications.length > 0 || org.foundedYear ? (
                <Block title={t('seva.registration')}>
                  <InfoCard>
                    <InfoRow icon={Building2} label={t('seva.regNumber')} value={org.regNumber} />
                    <InfoRow icon={Building2} label={t('seva.regAuthority')} value={org.regAuthority} />
                    <InfoRow icon={Building2} label={t('seva.darpan')} value={org.darpanId} />
                    <InfoRow icon={Building2} label={t('seva.founded')} value={org.foundedYear ? String(org.foundedYear) : null} />
                  </InfoCard>
                  {org.certifications.length > 0 ? (
                    <>
                      <AppText variant="small" weight="semibold" color="heading">
                        {t('web.seva.certifications')}
                      </AppText>
                      <Bullets items={org.certifications} />
                    </>
                  ) : null}
                </Block>
              ) : null}
              <Panel padding={20} style={[styles.stack, { backgroundColor: colors.accentSoft }]}>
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
              </Panel>
              <View style={styles.wrap}>
                {mine ? (
                  <WebButton icon={Settings2} label={t('seva.manage')} onPress={() => router.push(path('/seva/manage', { id: org.id }))} />
                ) : (
                  <OutlineLink label={t('seva.claim')} onPress={() => router.push(path('/seva/register', { claim: org.id }))} />
                )}
                <OutlineLink label={t('seva.reportShort')} icon={Flag} muted onPress={() => setReporting(true)} />
              </View>
              {reportDone ? (
                <AppText variant="small" color={reportDone === 'ok' ? 'success' : 'error'} accessibilityLiveRegion="polite">
                  {t(reportDone === 'ok' ? 'seva.reportThanks' : 'seva.reportFailed')}
                </AppText>
              ) : null}
            </View>
          </View>
          <BottomSheet visible={reporting} onClose={() => setReporting(false)} title={t('seva.report')}>
            <View style={styles.stack}>
              {(['wrong_contact', 'wrong_location', 'not_genuine', 'closed', 'duplicate', 'other'] as const).map((r) => (
                <ListRow key={r} title={t(`seva.reason.${r}`)} onPress={() => void sendReport(r)} />
              ))}
            </View>
          </BottomSheet>
        </>
      )}
    </WebPage>
  );
}

/* ------------------------------------------------------------------ my donation notes */

/** Browser "My donations": total beside a table of the person's own notes (kept in this browser). */
export function SevaWebDonations() {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const router = useRouter();
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  const { list, reload, remove } = useDonationNotes();
  const [removing, setRemoving] = useState<DonationNote | null>(null);
  const find = () => router.push({ pathname: '/seva/ngos', params: { help: 'donate' } } as never);
  const trash = (d: DonationNote) => (
    <WebPressable
      accessibilityRole="button"
      accessibilityLabel={`${t('seva.donationsRemove')}: ${d.orgName}`}
      onPress={() => setRemoving(d)}
      style={({ hovered, focused }) => [styles.icon, hovered && { backgroundColor: colors.primarySoft }, ring(colors, focused)]}
    >
      <Trash2 size={18} color={colors.textSecondary} />
    </WebPressable>
  );
  const orgLink = (d: DonationNote) => (
    <WebPressable
      accessibilityRole="link"
      accessibilityLabel={`${d.orgName}. ${t('seva.donationsOpenOrg')}`}
      onPress={() => router.push(path('/seva/ngo', { id: d.orgId }))}
      style={({ focused }) => [ring(colors, focused)]}
    >
      <AppText weight="semibold" color="primary" numberOfLines={2}>
        {d.orgName}
      </AppText>
    </WebPressable>
  );
  return (
    <WebPage>
      <PageHead title={t('seva.donationsTitle')} subtitle={t('seva.donationsSubtitle')} back={{ label: t('modules.seva.name'), to: '/seva' }} action={list && list !== 'failed' && list.length > 0 ? <WebButton icon={HandHeart} label={t('seva.donationsFind')} onPress={find} /> : undefined} />
      {list === null ? (
        <SkeletonLoader height={180} borderRadius={24} />
      ) : list === 'failed' ? (
        <WebEmpty icon={Gift} title={t('seva.error')} body={t('seva.errorHint')} actionLabel={t('common.retry')} onAction={() => void reload()} />
      ) : list.length === 0 ? (
        <WebEmpty icon={HandHeart} title={t('seva.donationsEmpty')} body={t('seva.donationsEmptyHint')} actionLabel={t('seva.donationsFind')} onAction={find} />
      ) : (
        <>
          <Grid columns={isMobile ? 1 : 2} gap={20}>
            <WebStat icon={Gift} label={t('seva.donationsTotal')} value={formatRupees(totalRupees(list))} hint={t('seva.donationsCount', { count: list.length })} />
            <Panel padding={24}>
              <AppText variant="small" color="textSecondary">
                {t('seva.donationsNote')}
              </AppText>
            </Panel>
          </Grid>
          {isMobile ? (
            <View style={styles.stack}>
              {list.map((d) => (
                <Panel key={d.id} padding={18} style={styles.stack}>
                  <View style={styles.headRow}>
                    <View style={styles.grow}>{orgLink(d)}</View>
                    <AppText weight="bold" color="primary">
                      {formatRupees(d.amountRupees)}
                    </AppText>
                  </View>
                  <AppText variant="small" color="textSecondary">
                    {fmtDate(d.donatedOn, language)}
                  </AppText>
                  {d.note ? <AppText variant="small">{d.note}</AppText> : null}
                  <View style={styles.wrap}>{trash(d)}</View>
                </Panel>
              ))}
            </View>
          ) : (
            <WebTable
              rows={list}
              rowKey={(d) => d.id}
              columns={[
                { key: 'org', header: t('web.seva.colOrg'), flex: 3, render: orgLink },
                { key: 'date', header: t('web.seva.colDate'), flex: 1.4, render: (d) => <AppText variant="small">{fmtDate(d.donatedOn, language)}</AppText> },
                { key: 'note', header: t('web.seva.colNote'), flex: 3, render: (d) => <AppText variant="small" color="textSecondary" numberOfLines={3}>{d.note}</AppText> },
                { key: 'amount', header: t('web.seva.colAmount'), flex: 1.2, render: (d) => <AppText weight="bold" color="primary">{formatRupees(d.amountRupees)}</AppText> },
                { key: 'x', header: '', flex: 0.5, render: trash },
              ]}
            />
          )}
        </>
      )}
      <ConfirmationDialog
        visible={removing !== null}
        title={t('seva.donationsRemoveTitle')}
        message={t('seva.donationsRemoveBody')}
        confirmLabel={t('seva.donationsRemove')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const rid = removing?.id;
          setRemoving(null);
          if (rid) void remove(rid);
        }}
      />
    </WebPage>
  );
}

/* ------------------------------------------------------------------ my requests */

const TONE: Record<MyApplication['status'], PillTone> = { submitted: 'warning', approved: 'success', rejected: 'error' };

function useMyOrgNames() {
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      const ids = await myOrgIds();
      if (!ids.ok) return;
      const out: { id: string; name: string }[] = [];
      for (const oid of ids.data.slice(0, 10)) {
        const o = await fetchOrg(oid);
        if (o.ok && o.data) out.push({ id: oid, name: o.data.name });
      }
      if (live) setOrgs(out);
    })();
    return () => {
      live = false;
    };
  }, []);
  return orgs;
}

/** Browser "My requests": registrations and claims with their review status, plus the organisations the person manages. */
export function SevaWebRequests() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { isMobile } = useBreakpoint();
  const { state, retry } = useMyRequests();
  const orgs = useMyOrgNames();
  const date = (iso: string) => fmtDate(iso, i18n.language);
  const kindLabel = (a: MyApplication) => t(a.kind === 'claim' ? 'seva.claim' : 'seva.requestNew');
  const nameOf = (a: MyApplication) => a.name || t(a.kind === 'claim' ? 'seva.claim' : 'seva.registerTitle');
  const note = (a: MyApplication) => (a.status === 'submitted' ? t('seva.requestWaiting') : a.status === 'approved' ? t('seva.requestApproved') : a.reviewerNote ? t('seva.requestNote', { note: a.reviewerNote }) : t('seva.requestRejected'));
  const add = () => router.push(path('/seva/register'));

  return (
    <WebPage>
      <PageHead
        title={t('seva.requestsTitle')}
        subtitle={t('seva.requestsSubtitle')}
        back={{ label: t('modules.seva.name'), to: '/seva' }}
        action={Array.isArray(state) && state.length > 0 ? <WebButton icon={Plus} label={t('seva.registerTitle')} onPress={add} /> : undefined}
      />
      {state === null ? (
        <SkeletonLoader height={160} borderRadius={24} />
      ) : state === 'signed-out' ? (
        <WebEmpty icon={ShieldCheck} title={t('seva.signInNeeded')} body={t('seva.requestsSignIn')} />
      ) : state === 'failed' ? (
        <WebEmpty icon={Building2} title={t('seva.error')} body={t('seva.errorHint')} actionLabel={t('common.retry')} onAction={retry} />
      ) : state.length === 0 ? (
        <WebEmpty icon={Building2} title={t('seva.requestsEmpty')} body={t('seva.requestsEmptyHint')} actionLabel={t('seva.registerTitle')} onAction={add} />
      ) : isMobile ? (
        <View style={styles.stack}>
          {state.map((a) => (
            <Panel key={a.id} padding={18} style={styles.stack}>
              <View style={styles.headRow}>
                <AppText weight="semibold" color="heading" style={styles.grow}>
                  {nameOf(a)}
                </AppText>
                <StatusPill label={t(`seva.appStatus.${a.status}`)} tone={TONE[a.status]} />
              </View>
              <AppText variant="small" color="textSecondary">
                {[kindLabel(a), a.city || null, t('seva.requestSent', { date: date(a.createdAt) })].filter(Boolean).join(' · ')}
              </AppText>
              <AppText variant="small">{note(a)}</AppText>
            </Panel>
          ))}
        </View>
      ) : (
        <WebTable
          rows={state}
          rowKey={(a) => a.id}
          columns={[
            { key: 'name', header: t('web.seva.colName'), flex: 3, render: (a) => <AppText weight="semibold" color="heading" numberOfLines={2}>{nameOf(a)}</AppText> },
            { key: 'type', header: t('web.seva.colType'), flex: 1.4, render: (a) => <AppText variant="small">{kindLabel(a)}</AppText> },
            { key: 'city', header: t('web.seva.colCity'), flex: 1.4, render: (a) => <AppText variant="small" color="textSecondary">{a.city}</AppText> },
            { key: 'sent', header: t('web.seva.colSent'), flex: 1.3, render: (a) => <AppText variant="small">{date(a.createdAt)}</AppText> },
            { key: 'status', header: t('web.seva.colStatus'), flex: 3, render: (a) => (
              <View style={styles.stack}>
                <View style={styles.wrap}><StatusPill label={t(`seva.appStatus.${a.status}`)} tone={TONE[a.status]} /></View>
                <AppText variant="caption" color="textSecondary">{note(a)}</AppText>
              </View>
            ) },
          ]}
        />
      )}
      {orgs.length > 0 ? (
        <View style={styles.stack}>
          <SectionHead title={t('seva.myOrgs')} />
          <Panel padding={8}>
            {orgs.map((o) => (
              <ListRow key={o.id} icon={ShieldCheck} title={o.name} subtitle={t('seva.manage')} onPress={() => router.push(path('/seva/manage', { id: o.id }))} />
            ))}
          </Panel>
        </View>
      ) : null}
    </WebPage>
  );
}

/* ------------------------------------------------------------------ photos */

/** Browser photo page: a responsive grid of the organisation's own pictures with their credit lines. */
export function SevaWebMedia() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { columns } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [org, setOrg] = useState<OrgDetail | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [openUrl, setOpenUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    void fetchOrg(id).then((r) => (r.ok ? setOrg(r.data) : setFailed(true)));
  }, [id]);
  return (
    <WebPage>
      <PageHead title={t('seva.media')} subtitle={org?.name} back={id ? { label: org?.name ?? t('seva.profile'), to: `/seva/ngo?id=${encodeURIComponent(id)}` } : undefined} />
      {failed ? (
        <WebEmpty icon={Building2} title={t('seva.error')} body={t('seva.errorHint')} />
      ) : org === undefined && id ? (
        <SkeletonLoader height={260} borderRadius={24} />
      ) : !org || org.photos.length === 0 ? (
        <WebEmpty icon={Building2} title={t('seva.notFound')} body={t('seva.notFoundHint')} />
      ) : (
        <>
          <Grid columns={Math.min(4, columns + 1)} gap={18}>
            {org.photos.map((u, i) => (
              <WebPressable
                key={u}
                accessibilityRole="button"
                accessibilityLabel={t('seva.mediaPhoto', { n: i + 1 })}
                onPress={() => setOpenUrl(u)}
                style={({ focused }) => [styles.mediaCell, ring(colors, focused)]}
              >
                <Image source={{ uri: u }} contentFit="cover" style={[styles.mediaTile, { backgroundColor: colors.accentSoft }]} accessible={false} />
                <AppText variant="caption" color="textSecondary" numberOfLines={2}>
                  {creditFor(org, u) ?? ' '}
                </AppText>
              </WebPressable>
            ))}
          </Grid>
          <AppText variant="caption" color="textSecondary">
            {t('seva.mediaHint')}
          </AppText>
          <PhotoViewer url={openUrl} credit={openUrl ? creditFor(org, openUrl) : null} name={org.name} onClose={() => setOpenUrl(null)} />
        </>
      )}
    </WebPage>
  );
}

/** Frames a phone-built form screen (register, manage, admin) as a centred workspace column instead of a stretched page. */
export function SevaWebFrame({ children, maxWidth = 880 }: { children: ReactNode; maxWidth?: number }) {
  // The phone screen inside pads itself by screenPadding; top up to the standard page gutter so its content lines up with other pages.
  const gutter = useGutter();
  return (
    <View style={[styles.frameOuter, { paddingHorizontal: Math.max(0, gutter - screenPadding) }]}>
      <View style={[styles.frameInner, { maxWidth: Math.min(maxWidth, CONTENT_MAX) }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  grow: { flex: 1, gap: 4, minWidth: 0 },
  layout: { gap: 28, alignItems: 'flex-start' },
  main: { flex: 1, minWidth: 0, width: '100%', gap: 28 },
  side: { gap: 20, width: '100%' },
  head: { gap: 14 },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 12, borderRadius: 999, alignSelf: 'flex-start', cursor: 'pointer' as never },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 16, borderRadius: 999, justifyContent: 'center', cursor: 'pointer' as never },
  outline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 22, borderRadius: 999, borderWidth: 1.5, alignSelf: 'flex-start', cursor: 'pointer' as never },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, cursor: 'pointer' as never },
  disc: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  cause: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, minHeight: 72, cursor: 'pointer' as never },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1 },
  input: { flex: 1, fontSize: 15, minHeight: 42 },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  contactRow: { maxWidth: '100%', minWidth: 0 },
  identity: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 },
  helpTag: { minHeight: 28, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photo: { width: 168, height: 120, borderRadius: 16, overflow: 'hidden', cursor: 'pointer' as never },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', cursor: 'pointer' as never },
  mediaCell: { gap: 6, cursor: 'pointer' as never },
  mediaTile: { width: '100%', aspectRatio: 1, borderRadius: 18 },
  frameOuter: { flex: 1, alignItems: 'center' },
  frameInner: { flex: 1, width: '100%' },
});
