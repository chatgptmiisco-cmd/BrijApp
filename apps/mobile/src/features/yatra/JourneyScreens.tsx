import { track } from '@/core/analytics/analytics-runtime';
import { JourneyMap } from '@/core/maps/JourneyMap';
import { SegmentedControl } from '@/components/SegmentedControl';
import { filterJourneys, totalDistanceM, type PeriodFilter, type SourceFilter } from './history-filter';
import { ShareCardSheet } from './ShareCardSheet';
import { PhotosSection } from './PhotosSection';
import { photoFileNames } from './media-sql';
import { deletePhotoFiles } from './photo-service';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Footprints } from 'lucide-react-native';
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { randomUUID } from 'expo-crypto';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ListGroup } from '@/components/ListGroup';
import { SkeletonLoader } from '@/components/Progress';
import { StatusPill } from '@/components/StatusPill';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { requestSync } from '@/core/sync/cloud-sync';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState } from '@/components/States';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useYatraStore } from '@/stores/yatra-store';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDuration, formatJourneyDate, formatKm, parseKm, parseManualDate } from './format';
import {
  createManualSession,
  deleteSaved,
  updateMeta,
  type Completion,
  type SessionRow,
} from './yatra-persistence';
import { yatraRecorder } from './yatra-recorder';

export const COMPLETION_KEY: Record<Completion, string> = {
  completed: 'yatra.completed',
  partial: 'yatra.partial',
  abandoned: 'yatra.abandoned',
};
const COMPLETIONS: readonly Completion[] = ['completed', 'partial', 'abandoned'];

export function CompletionChips({
  value,
  onChange,
}: {
  value: Completion;
  onChange: (c: Completion) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {COMPLETIONS.map((c) => {
        const selected = c === value;
        return (
          <PressableScale
            key={c}
            onPress={() => onChange(c)}
            feedback
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(COMPLETION_KEY[c])}
            style={[
              styles.chip,
              { backgroundColor: selected ? colors.primary : colors.primarySoft },
            ]}
          >
            <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'text'}>
              {t(COMPLETION_KEY[c])}
            </AppText>
          </PressableScale>
        );
      })}
    </View>
  );
}

export function SourceBadge({ session }: { session: SessionRow }) {
  const { t } = useTranslation();
  if (session.source === 'manual') return <StatusPill label={t('yatra.sourceManual')} />;
  if (session.uncertain) {
    return <StatusPill tone="warning" label={`${t('yatra.sourceGps')} · ${t('yatra.estimate')}`} />;
  }
  return <StatusPill tone="primary" label={t('yatra.sourceGps')} />;
}

export function distanceOf(s: SessionRow): number {
  return s.source === 'manual' ? (s.manualDistanceM ?? 0) : s.distanceM;
}

/** ---------- Review & save ---------- */

export function JourneyReviewScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language } = useTheme();
  const open = useYatraStore((s) => s.open);
  const refresh = useYatraStore((s) => s.refresh);
  const [name, setName] = useState(open?.name ?? '');
  const [note, setNote] = useState('');
  const [completion, setCompletion] = useState<Completion>(
    open?.uncertain ? 'partial' : 'completed',
  );
  const [saving, setSaving] = useState(false);

  if (!open || open.state !== 'FINISHING') return <Redirect href="/yatra" />;
  const intl = intlLocaleFor(language);

  const save = async () => {
    setSaving(true);
    try {
      await yatraRecorder.finish(open, completion);
      if (completion === 'completed') track('yatra_complete');
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await updateMeta(
        db,
        owner.id,
        open.id,
        { name: name.trim() || open.name, completion, note: note.trim() || null },
        new Date().toISOString(),
      );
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
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('yatra.reviewTitle')} />
      <SpiritualCard tone="accent">
        <View style={styles.statsRow}>
          <View style={styles.grow}>
            <AppText variant="small" color="textSecondary">
              {t('yatra.distanceLabel')}
            </AppText>
            <AppText variant="headline" weight="bold">
              {t('yatra.km', { value: formatKm(open.distanceM, intl) })}
            </AppText>
          </View>
          <View style={styles.grow}>
            <AppText variant="small" color="textSecondary">
              {t('yatra.timeLabel')}
            </AppText>
            <AppText variant="headline" weight="bold">
              {formatDuration(open.activeMs)}
            </AppText>
          </View>
        </View>
        {open.uncertain ? (
          <AppText variant="small" color="warning">
            {t('yatra.gapNote')}
          </AppText>
        ) : null}
      </SpiritualCard>
      <View style={styles.form}>
        <FormInput
          label={t('yatra.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={120}
        />
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {t('yatra.completionLabel')}
          </AppText>
          <CompletionChips value={completion} onChange={setCompletion} />
        </View>
        <FormInput
          label={t('yatra.noteLabel')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
        <PrimaryButton label={t('yatra.save')} onPress={() => void save()} loading={saving} />
      </View>
    </AppScreen>
  );
}

/** ---------- History ---------- */

export function JourneyHistoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, colors } = useTheme();
  const enter = useEntering();
  const allSaved = useYatraStore((s) => s.saved);
  const loaded = useYatraStore((s) => s.loaded);
  const intl = intlLocaleFor(language);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const saved = filterJourneys(allSaved, sourceFilter, periodFilter, new Date());
  const filtering = sourceFilter !== 'all' || periodFilter !== 'all';

  return (
    <AppScreen edges={['top', 'bottom']} scroll={false}>
      <AppHeader title={t('yatra.historyTitle')} />
      {!loaded ? (
        <View style={styles.skeletons}>
          <SkeletonLoader height={64} borderRadius={radius.xl} />
          <SkeletonLoader height={64} borderRadius={radius.xl} />
          <SkeletonLoader height={64} borderRadius={radius.xl} />
        </View>
      ) : allSaved.length === 0 ? (
        <EmptyState
          art="feather"
          title={t('ui.historyEmptyTitle')}
          body={t('ui.historyEmptyBody')}
          action={{
            label: t('ui.startJourneyAction'),
            primary: true,
            onPress: () => router.navigate('/yatra'),
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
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
            {t('ui.historySummary', {
              count: saved.length,
              distance: formatKm(totalDistanceM(saved, distanceOf), intl),
            })}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {t('ui.historyLocalOnly')}
          </AppText>
          {saved.length === 0 && filtering ? (
            <AppText color="textSecondary">{t('ui.historyNoMatch')}</AppText>
          ) : null}
          <Animated.View entering={enter(0)}>
            <ListGroup>
              {saved.map((item) => (
                <PressableScale
                  key={item.id}
                  onPress={() =>
                    router.push({ pathname: '/journey/[id]', params: { id: item.id } })
                  }
                  feedback
                  scaleTo={0.99}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${t('yatra.km', { value: formatKm(distanceOf(item), intl) })}`}
                  style={styles.journeyRow}
                >
                  <View style={styles.grow}>
                    <AppText weight="semibold" numberOfLines={2}>
                      {item.name}
                    </AppText>
                    <AppText variant="small" color="textSecondary">
                      {formatJourneyDate(item.startedAt, item.timezone, intl)} ·{' '}
                      {t('yatra.km', { value: formatKm(distanceOf(item), intl) })}
                    </AppText>
                  </View>
                  <SourceBadge session={item} />
                  <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
                </PressableScale>
              ))}
            </ListGroup>
          </Animated.View>
        </ScrollView>
      )}
    </AppScreen>
  );
}

/** ---------- Detail ---------- */

export function JourneyDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { language } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useYatraStore((s) => s.saved.find((j) => j.id === id));
  const refresh = useYatraStore((s) => s.refresh);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sharePreview, setSharePreview] = useState(false);
  const intl = intlLocaleFor(language);

  if (!session) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('yatra.detailTitle')} />
        <EmptyState icon={Footprints} title={t('yatra.notFound')} body="" />
      </AppScreen>
    );
  }

  const km = formatKm(distanceOf(session), intl);
  const source =
    session.source === 'manual'
      ? t('yatra.sourceManual')
      : session.uncertain
        ? t('yatra.estimate')
        : t('yatra.sourceGps');
  // No route, coordinates, phone number or exact time: only name, distance, source label and date.
  const message = t('yatra.shareMessage', {
    name: session.name,
    distance: km,
    source,
    date: formatJourneyDate(session.startedAt, session.timezone, intl),
  });

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('yatra.detailTitle')} />
      <SpiritualCard tone="accent">
        <View style={styles.pillRow}>
          <SourceBadge session={session} />
          {session.completion ? <StatusPill label={t(COMPLETION_KEY[session.completion])} /> : null}
        </View>
        <AppText variant="subtitle">{session.name}</AppText>
        <AppText variant="small" color="textSecondary">
          {formatJourneyDate(session.startedAt, session.timezone, intl)}
        </AppText>
        <View style={styles.statsRow}>
          <View style={styles.grow}>
            <AppText variant="small" color="textSecondary">
              {session.source === 'manual' ? t('yatra.statsManual') : t('yatra.distanceLabel')}
            </AppText>
            <AppText variant="headline" weight="bold">
              {t('yatra.km', { value: km })}
            </AppText>
          </View>
          {session.source === 'gps' ? (
            <View style={styles.grow}>
              <AppText variant="small" color="textSecondary">
                {t('yatra.timeLabel')}
              </AppText>
              <AppText variant="headline" weight="bold">
                {formatDuration(session.activeMs)}
              </AppText>
            </View>
          ) : null}
        </View>
        {session.uncertain ? (
          <AppText variant="small" color="warning">
            {t('yatra.gapNote')}
          </AppText>
        ) : null}
      </SpiritualCard>
      {session.note ? (
        <SpiritualCard tone="plain">
          <AppText color="textSecondary">{session.note}</AppText>
        </SpiritualCard>
      ) : null}

      {session.source === 'gps' ? (
        <JourneyMap
          ownerId={session.ownerId}
          sessionId={session.id}
          pointVersion={session.acceptedCount}
          height={280}
          live={false}
        />
      ) : null}

      <PhotosSection ownerId={session.ownerId} sessionId={session.id} />

      <View style={styles.form}>
        <PrimaryButton label={t('yatra.shareCta')} onPress={() => setSharePreview(true)} />
        <SecondaryButton label={t('yatra.deleteJourney')} onPress={() => setConfirmDelete(true)} />
      </View>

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
            router.back();
          } catch {
            toast.show(t('yatra.saveError'), 'error');
          }
        }}
      />
    </AppScreen>
  );
}

/** ---------- Manual entry ---------- */

export function ManualJourneyScreen() {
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

  const save = async () => {
    const timezone = deviceTimeZone();
    const today = localDateOf(Date.now(), timezone);
    const date = parseManualDate(day, month, year, today);
    const km = parseKm(distance);
    const next = {
      date: date ? undefined : t('yatra.errDate'),
      distance: km !== null ? undefined : t('yatra.errDistance'),
    };
    setErrors(next);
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
      router.back();
    } catch {
      toast.show(t('yatra.saveError'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('yatra.manualTitle')} />
      <AppText variant="small" color="textSecondary">
        {t('yatra.manualNote')}
      </AppText>
      <View style={styles.form}>
        <FormInput
          label={t('yatra.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={120}
          placeholder={t('yatra.defaultName')}
        />
        <View style={styles.dateRow}>
          <View style={styles.grow}>
            <FormInput
              label={t('yatra.fieldDay')}
              value={day}
              onChangeText={setDay}
              numeric
              maxLength={2}
              error={errors.date}
            />
          </View>
          <View style={styles.grow}>
            <FormInput
              label={t('yatra.fieldMonth')}
              value={month}
              onChangeText={setMonth}
              numeric
              maxLength={2}
            />
          </View>
          <View style={styles.grow}>
            <FormInput
              label={t('yatra.fieldYear')}
              value={year}
              onChangeText={setYear}
              numeric
              maxLength={4}
            />
          </View>
        </View>
        <FormInput
          label={t('yatra.fieldDistance')}
          value={distance}
          onChangeText={setDistance}
          keyboardType="decimal-pad"
          maxLength={7}
          error={errors.distance}
        />
        <View style={styles.group}>
          <AppText variant="small" weight="semibold">
            {t('yatra.completionLabel')}
          </AppText>
          <CompletionChips value={completion} onChange={setCompletion} />
        </View>
        <FormInput
          label={t('yatra.noteLabel')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
        <PrimaryButton label={t('yatra.save')} onPress={() => void save()} loading={saving} />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, marginTop: spacing.lg },
  group: { gap: spacing.sm },
  grow: { flex: 1, gap: 2 },
  statsRow: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  journeyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  skeletons: { gap: spacing.md, marginTop: spacing.md },
  list: { paddingBottom: spacing.xxl },
  dateRow: { flexDirection: 'row', gap: spacing.sm },
});
