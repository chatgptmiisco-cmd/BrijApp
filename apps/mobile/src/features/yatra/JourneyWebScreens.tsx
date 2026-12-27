import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { ArrowLeft, Footprints, History, MapPinOff, PencilLine, Share2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { AppText } from '@/components/AppText';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { SkeletonLoader } from '@/components/Progress';
import { SegmentedControl } from '@/components/SegmentedControl';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { track as trackEvent } from '@/core/analytics/analytics-runtime';
import { haptic } from '@/core/haptics';
import { identityRepository } from '@/core/identity/identity-repository';
import { JourneyMap } from '@/core/maps/JourneyMap';
import { requestSync } from '@/core/sync/cloud-sync';
import { getDatabase } from '@/core/storage/database';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { WebButton } from '@/web/ui/WebButton';
import { WebChoice } from '@/web/ui/WebChoice';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebFormPage } from '@/web/ui/WebFormPage';
import { WebListDetail } from '@/web/ui/WebListDetail';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { formatDuration, formatJourneyDate, formatKm, parseKm, parseManualDate } from './format';
import { filterJourneys, totalDistanceM, type PeriodFilter, type SourceFilter } from './history-filter';
import { COMPLETION_KEY, SourceBadge, distanceOf } from './JourneyScreens';
import { photoFileNames } from './media-sql';
import { PhotosSection } from './PhotosSection';
import { deletePhotoFiles } from './photo-service';
import { ShareCardSheet } from './ShareCardSheet';
import { createManualSession, deleteSaved, updateMeta, type Completion, type SessionRow } from './yatra-persistence';
import { yatraRecorder } from './yatra-recorder';

const COMPLETION_ORDER: readonly Completion[] = ['completed', 'partial', 'abandoned'];

function useCompletionItems() {
  const { t } = useTranslation();
  return COMPLETION_ORDER.map((c) => ({ key: c, label: t(COMPLETION_KEY[c]) }));
}

/** One journey's headline numbers: distance, active time (GPS journeys) and the gap warning. */
function JourneyFacts({ session, intl }: { session: SessionRow; intl: string }) {
  const { t } = useTranslation();
  const km = t('yatra.km', { value: formatKm(distanceOf(session), intl) });
  return (
    <View style={styles.facts}>
      <View style={styles.factsRow}>
        <View style={styles.factCell}>
          <WebStat label={session.source === 'manual' ? t('yatra.statsManual') : t('yatra.distanceLabel')} value={km} />
        </View>
        {session.source === 'gps' ? (
          <View style={styles.factCell}>
            <WebStat label={t('yatra.timeLabel')} value={formatDuration(session.activeMs)} />
          </View>
        ) : null}
      </View>
      {session.uncertain ? (
        <AppText variant="small" color="warning">
          {t('yatra.gapNote')}
        </AppText>
      ) : null}
    </View>
  );
}

function RouteNote() {
  const { t } = useTranslation();
  return <WebEmpty icon={MapPinOff} title={t('web.journeys.noRouteTitle')} body={t('web.journeys.noRouteBody')} />;
}

/* ------------------------------------------------------------------------------------------ history */

export function JourneyHistoryWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors } = useTheme();
  const { isMobile, isWide, height } = useBreakpoint();
  const allSaved = useYatraStore((s) => s.saved);
  const loaded = useYatraStore((s) => s.loaded);
  const intl = intlLocaleFor(language);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const saved = filterJourneys(allSaved, sourceFilter, periodFilter, new Date());
  const filtering = sourceFilter !== 'all' || periodFilter !== 'all';
  const selected = saved.find((s) => s.id === selectedId) ?? (isMobile ? undefined : saved[0]);
  const completed = allSaved.filter((s) => s.completion === 'completed').length;
  const paneHeight = Math.max(520, Math.min(900, height - 140));

  const actions = (
    <>
      <WebButton kind="quiet" icon={PencilLine} label={t('web.journeys.addManual')} onPress={() => router.push('/journey/manual')} />
      <WebButton icon={Footprints} label={t('ui.startJourneyAction')} onPress={() => router.navigate('/yatra')} />
    </>
  );

  const list = (
    <View style={styles.listCol}>
      <SegmentedControl
        accessibilityLabel={t('ui.historyFilterPeriod')}
        value={periodFilter}
        onChange={setPeriodFilter}
        options={[
          { value: 'all', label: t('ui.historyAll') },
          { value: 'month', label: t('ui.historyMonth') },
          { value: 'year', label: t('ui.historyYear') },
        ]}
      />
      <SegmentedControl
        accessibilityLabel={t('ui.historyFilterSource')}
        value={sourceFilter}
        onChange={setSourceFilter}
        options={[
          { value: 'all', label: t('ui.historyAll') },
          { value: 'gps', label: t('yatra.sourceGps') },
          { value: 'manual', label: t('yatra.sourceManual') },
        ]}
      />
      <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
        {t('ui.historySummary', { count: saved.length, distance: formatKm(totalDistanceM(saved, distanceOf), intl) })}
      </AppText>
      {saved.length === 0 && filtering ? <AppText color="textSecondary">{t('ui.historyNoMatch')}</AppText> : null}
      <View role="list" aria-label={t('web.journeys.listLabel')} style={styles.rows}>
        {saved.map((item) => {
          const on = selected?.id === item.id && !isMobile;
          return (
            <View key={item.id} role="listitem">
              <WebPressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${item.name}, ${t('yatra.km', { value: formatKm(distanceOf(item), intl) })}`}
                onPress={() => (isMobile ? router.push({ pathname: '/journey/[id]', params: { id: item.id } }) : setSelectedId(item.id))}
                style={({ hovered, focused }) => [
                  styles.row,
                  { backgroundColor: on ? colors.primarySoft : hovered ? colors.accentSoft : colors.card, borderColor: on ? colors.primary : colors.separator },
                  { transitionProperty: 'background-color, border-color', transitionDuration: '140ms' } as never,
                  focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
                ]}
              >
                <View style={styles.rowText}>
                  <AppText weight="semibold" numberOfLines={2}>
                    {item.name}
                  </AppText>
                  <AppText variant="small" color="textSecondary">
                    {formatJourneyDate(item.startedAt, item.timezone, intl)} · {t('yatra.km', { value: formatKm(distanceOf(item), intl) })}
                  </AppText>
                </View>
                <SourceBadge session={item} />
              </WebPressable>
            </View>
          );
        })}
      </View>
    </View>
  );

  const detail = selected ? (
    <Panel padding={isMobile ? 16 : 24} style={styles.preview}>
      <View style={styles.pillRow}>
        <SourceBadge session={selected} />
        {selected.completion ? <StatusPill label={t(COMPLETION_KEY[selected.completion])} /> : null}
      </View>
      <AppText display variant="headline" color="heading" role="heading" aria-level={2}>
        {selected.name}
      </AppText>
      <AppText color="textSecondary">{formatJourneyDate(selected.startedAt, selected.timezone, intl)}</AppText>
      <JourneyFacts session={selected} intl={intl} />
      {selected.source === 'gps' ? (
        <View style={styles.mapFrame}>
          <JourneyMap key={selected.id} ownerId={selected.ownerId} sessionId={selected.id} pointVersion={selected.acceptedCount} height={Math.max(300, paneHeight - 330)} live={false} />
        </View>
      ) : (
        <RouteNote />
      )}
      <WebButton label={t('web.journeys.openFull')} onPress={() => router.push({ pathname: '/journey/[id]', params: { id: selected.id } })} />
    </Panel>
  ) : (
    <WebEmpty icon={Footprints} title={t('web.journeys.selectTitle')} body={t('web.journeys.selectBody')} />
  );

  return (
    <WebPage>
      <WebPageHead kicker={t('modules.yatra.name')} title={t('yatra.historyTitle')} lead={t('web.journeys.historyLead')} actions={actions} />
      {!loaded ? (
        <View accessibilityLabel={t('web.journeys.loading')} style={styles.skeletons}>
          <SkeletonLoader height={96} borderRadius={24} />
          <SkeletonLoader height={72} borderRadius={24} />
          <SkeletonLoader height={72} borderRadius={24} />
        </View>
      ) : allSaved.length === 0 ? (
        <WebEmpty icon={Footprints} title={t('ui.historyEmptyTitle')} body={t('ui.historyEmptyBody')} actionLabel={t('ui.startJourneyAction')} onAction={() => router.navigate('/yatra')} />
      ) : (
        <>
          <Reveal>
            <Grid columns={isMobile ? 2 : 3} gap={16}>
              <WebStat icon={History} label={t('web.journeys.statJourneys')} value={String(allSaved.length)} />
              <WebStat icon={Footprints} label={t('web.journeys.statDistance')} value={t('yatra.km', { value: formatKm(totalDistanceM(allSaved, distanceOf), intl) })} />
              {isMobile ? <View /> : <WebStat label={t('web.journeys.statCompleted')} value={String(completed)} />}
            </Grid>
          </Reveal>
          <Reveal delay={80}>
            <AppText variant="caption" color="textSecondary">
              {t('ui.historyLocalOnly')}
            </AppText>
            <View style={styles.gap} />
            <WebListDetail list={list} detail={detail} showDetail={!isMobile} listWidth={isWide ? 400 : 330} {...(isMobile ? {} : { fixedHeight: paneHeight })} />
          </Reveal>
        </>
      )}
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ detail */

export function JourneyDetailWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language, colors } = useTheme();
  const { isMobile, isWide, height } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useYatraStore((s) => s.saved.find((j) => j.id === id));
  const loaded = useYatraStore((s) => s.loaded);
  const refresh = useYatraStore((s) => s.refresh);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharePreview, setSharePreview] = useState(false);
  const intl = intlLocaleFor(language);

  if (!session) {
    return (
      <WebPage maxWidth={780}>
        {loaded ? (
          <WebEmpty icon={Footprints} title={t('yatra.notFound')} actionLabel={t('web.journeys.backToHistory')} onAction={() => router.replace('/journey/history')} />
        ) : (
          <SkeletonLoader height={240} borderRadius={24} />
        )}
      </WebPage>
    );
  }

  const km = formatKm(distanceOf(session), intl);
  const source = session.source === 'manual' ? t('yatra.sourceManual') : session.uncertain ? t('yatra.estimate') : t('yatra.sourceGps');
  // No route, coordinates, phone number or exact time: only name, distance, source label and date.
  const message = t('yatra.shareMessage', { name: session.name, distance: km, source, date: formatJourneyDate(session.startedAt, session.timezone, intl) });
  const mapHeight = isWide ? Math.max(440, Math.min(700, height - 280)) : isMobile ? 300 : 440;

  const map =
    session.source === 'gps' ? (
      <Panel padding={isMobile ? 8 : 12} style={styles.mapPanel}>
        <AppText variant="caption" weight="bold" color="textSecondary" style={[styles.panelLabel, { letterSpacing: track(2) }]}>
          {t('web.journeys.routeHeading').toUpperCase()}
        </AppText>
        <JourneyMap ownerId={session.ownerId} sessionId={session.id} pointVersion={session.acceptedCount} height={mapHeight} live={false} />
      </Panel>
    ) : (
      <RouteNote />
    );

  const side = (
    <View style={styles.sideCol}>
      <JourneyFacts session={session} intl={intl} />
      {session.note ? (
        <Panel padding={20} style={styles.noteBox}>
          <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
            {t('web.journeys.noteHeading').toUpperCase()}
          </AppText>
          <AppText serif color="textSecondary">
            {session.note}
          </AppText>
        </Panel>
      ) : null}
      <Panel padding={20} style={styles.noteBox}>
        <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
          {t('web.journeys.actionsHeading').toUpperCase()}
        </AppText>
        <View style={styles.actionRow}>
          <WebButton icon={Share2} label={t('yatra.shareCta')} onPress={() => setSharePreview(true)} />
          <WebButton kind="quiet" icon={Trash2} label={t('yatra.deleteJourney')} onPress={() => setConfirmDelete(true)} />
        </View>
      </Panel>
    </View>
  );

  return (
    <WebPage>
      <View style={styles.crumb}>
        <WebPressable
          accessibilityRole="link"
          accessibilityLabel={t('web.journeys.backToHistory')}
          onPress={() => router.navigate('/journey/history')}
          style={({ hovered, focused }) => [styles.back, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
        >
          <ArrowLeft size={18} color={colors.primary} />
          <AppText variant="button" weight="bold" color="primary">
            {t('web.journeys.backToHistory')}
          </AppText>
        </WebPressable>
      </View>
      <WebPageHead
        kicker={t('web.journeys.detailKicker')}
        title={session.name}
        lead={formatJourneyDate(session.startedAt, session.timezone, intl)}
        actions={
          <View style={styles.pillRow}>
            <SourceBadge session={session} />
            {session.completion ? <StatusPill label={t(COMPLETION_KEY[session.completion])} /> : null}
          </View>
        }
      />
      <Reveal>
        {isWide ? (
          <View style={styles.cols}>
            <View style={styles.mainCol}>{map}</View>
            <View style={styles.sideFixed}>{side}</View>
          </View>
        ) : (
          <View style={styles.stack}>
            {map}
            {side}
          </View>
        )}
      </Reveal>
      <Panel padding={isMobile ? 16 : 24}>
        <AppText display variant="title" color="heading" role="heading" aria-level={2} style={styles.photosTitle}>
          {t('web.journeys.photosHeading')}
        </AppText>
        <PhotosSection ownerId={session.ownerId} sessionId={session.id} />
      </Panel>

      <ShareCardSheet
        visible={sharePreview}
        onClose={() => setSharePreview(false)}
        ownerId={session.ownerId}
        sessionId={session.id}
        hasRoute={session.source === 'gps'}
        name={session.name}
        distanceText={t('yatra.km', { value: km })}
        dateText={formatJourneyDate(session.startedAt, session.timezone, intl)}
        sourceText={source}
        message={message}
      />
      <ConfirmationDialog
        visible={confirmDelete}
        title={t('yatra.deleteTitle')}
        message={t('yatra.deleteBody')}
        destructive
        confirmLabel={t('yatra.deleteJourney')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          try {
            const owner = await identityRepository.ensureActiveOwner();
            const { db } = await getDatabase();
            // collect the photo files first; the records go with the journey, then the files are removed
            const photoFiles = await photoFileNames(db, owner.id, session.id);
            if (await deleteSaved(db, owner.id, session.id)) deletePhotoFiles(owner.id, photoFiles);
            await refresh();
            router.replace('/journey/history');
          } catch {
            toast.show(t('yatra.saveError'), 'error');
          }
        }}
      />
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ review */

export function JourneyReviewWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language } = useTheme();
  const open = useYatraStore((s) => s.open);
  const refresh = useYatraStore((s) => s.refresh);
  const [name, setName] = useState(open?.name ?? '');
  const [note, setNote] = useState('');
  const [completion, setCompletion] = useState<Completion>(open?.uncertain ? 'partial' : 'completed');
  const [saving, setSaving] = useState(false);
  const items = useCompletionItems();

  if (!open || open.state !== 'FINISHING') return <Redirect href="/yatra" />;
  const intl = intlLocaleFor(language);

  const save = async () => {
    setSaving(true);
    try {
      await yatraRecorder.finish(open, completion);
      if (completion === 'completed') trackEvent('yatra_complete');
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await updateMeta(db, owner.id, open.id, { name: name.trim() || open.name, completion, note: note.trim() || null }, new Date().toISOString());
      haptic.success();
      await refresh();
      requestSync();
      router.replace('/yatra');
    } catch {
      toast.show(t('yatra.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WebFormPage
      title={t('yatra.reviewTitle')}
      lead={t('web.journeys.reviewLead')}
      aside={
        <>
          <Grid columns={1} gap={16}>
            <WebStat label={t('yatra.distanceLabel')} value={t('yatra.km', { value: formatKm(open.distanceM, intl) })} />
            <WebStat label={t('yatra.timeLabel')} value={formatDuration(open.activeMs)} />
          </Grid>
          {open.uncertain ? (
            <AppText variant="small" color="warning">
              {t('yatra.gapNote')}
            </AppText>
          ) : null}
          <Panel padding={20}>
            <AppText display variant="subtitle" color="heading">
              {t('web.journeys.reviewAsideTitle')}
            </AppText>
            <AppText variant="small" serif color="textSecondary" style={styles.asideBody}>
              {t('web.journeys.reviewAsideBody')}
            </AppText>
          </Panel>
        </>
      }
    >
      <FormInput label={t('yatra.nameLabel')} value={name} onChangeText={setName} maxLength={120} />
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {t('yatra.completionLabel')}
        </AppText>
        <WebChoice label={t('yatra.completionLabel')} items={items} value={completion} onChange={setCompletion} />
      </View>
      <FormInput label={t('yatra.noteLabel')} value={note} onChangeText={setNote} maxLength={500} multiline />
      <WebButton label={t('yatra.save')} onPress={() => void save()} disabled={saving} />
    </WebFormPage>
  );
}

/* ------------------------------------------------------------------------------------------ manual */

export function ManualJourneyWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const refresh = useYatraStore((s) => s.refresh);
  const [name, setName] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [distance, setDistance] = useState('');
  const [note, setNote] = useState('');
  const [completion, setCompletion] = useState<Completion>('completed');
  const [errors, setErrors] = useState<{ date?: string; distance?: string }>({});
  const [saving, setSaving] = useState(false);
  const items = useCompletionItems();

  const save = async () => {
    const timezone = deviceTimeZone();
    const today = localDateOf(Date.now(), timezone);
    const date = parseManualDate(day, month, year, today);
    const km = parseKm(distance);
    setErrors({ date: date ? undefined : t('yatra.errDate'), distance: km !== null ? undefined : t('yatra.errDistance') });
    if (!date || km === null) return;
    setSaving(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await createManualSession(db, {
        id: randomUUID(),
        ownerId: owner.id,
        name: name.trim() || t('yatra.defaultName'),
        startedAt: `${date}T00:00:00.000Z`,
        distanceKm: km,
        completion,
        note: note.trim() || null,
        timezone: 'UTC', // a manual date has no time of day: keep it exactly as entered
        now: new Date().toISOString(),
      });
      haptic.success();
      await refresh();
      requestSync();
      router.replace('/journey/history');
    } catch {
      toast.show(t('yatra.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WebFormPage
      title={t('yatra.manualTitle')}
      lead={t('web.journeys.manualLead')}
      aside={
        <Panel padding={20}>
          <AppText display variant="subtitle" color="heading">
            {t('web.journeys.manualAsideTitle')}
          </AppText>
          <AppText variant="small" serif color="textSecondary" style={styles.asideBody}>
            {t('web.journeys.manualAsideBody')}
          </AppText>
          <AppText variant="small" color="textSecondary" style={styles.asideBody}>
            {t('yatra.manualNote')}
          </AppText>
        </Panel>
      }
    >
      <FormInput label={t('yatra.nameLabel')} value={name} onChangeText={setName} maxLength={120} placeholder={t('yatra.defaultName')} />
      <View role="group" aria-label={t('web.journeys.dateGroup')} style={styles.group}>
        <AppText variant="small" weight="semibold" color="textSecondary">
          {t('web.journeys.dateGroup')}
        </AppText>
        <View style={styles.dateRow}>
          <View style={styles.dateCell}>
            <FormInput label={t('yatra.fieldDay')} value={day} onChangeText={setDay} numeric maxLength={2} error={errors.date} />
          </View>
          <View style={styles.dateCell}>
            <FormInput label={t('yatra.fieldMonth')} value={month} onChangeText={setMonth} numeric maxLength={2} />
          </View>
          <View style={[styles.dateCell, styles.yearCell]}>
            <FormInput label={t('yatra.fieldYear')} value={year} onChangeText={setYear} numeric maxLength={4} />
          </View>
        </View>
      </View>
      <FormInput label={t('yatra.fieldDistance')} value={distance} onChangeText={setDistance} keyboardType="decimal-pad" maxLength={7} error={errors.distance} />
      <View style={styles.group}>
        <AppText variant="small" weight="semibold">
          {t('yatra.completionLabel')}
        </AppText>
        <WebChoice label={t('yatra.completionLabel')} items={items} value={completion} onChange={setCompletion} />
      </View>
      <FormInput label={t('yatra.noteLabel')} value={note} onChangeText={setNote} maxLength={500} multiline />
      <WebButton label={t('yatra.save')} onPress={() => void save()} disabled={saving} />
    </WebFormPage>
  );
}

const styles = StyleSheet.create({
  listCol: { gap: 14 },
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20, borderWidth: 1, cursor: 'pointer' as never },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  preview: { gap: 14 },
  mapFrame: { borderRadius: 20, overflow: 'hidden' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  facts: { gap: 10 },
  factsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  factCell: { flexGrow: 1, flexBasis: 150, minWidth: 0 },
  skeletons: { gap: 14 },
  gap: { height: 14 },
  crumb: { flexDirection: 'row', marginBottom: -28 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, cursor: 'pointer' as never },
  cols: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  mainCol: { flex: 1, minWidth: 0 },
  sideFixed: { width: 380, flexShrink: 0 },
  stack: { gap: 20 },
  sideCol: { gap: 16 },
  mapPanel: { gap: 8 },
  panelLabel: { paddingHorizontal: 12, paddingTop: 8 },
  noteBox: { gap: 8 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photosTitle: { marginBottom: 12 },
  group: { gap: 10 },
  dateRow: { flexDirection: 'row', gap: 12 },
  dateCell: { flex: 1, minWidth: 0 },
  yearCell: { flex: 1.4 },
  asideBody: { marginTop: 8 },
});
