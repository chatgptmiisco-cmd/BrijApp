import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Archive,
  BookOpen,
  Flower2,
  HeartHandshake,
  type LucideIcon,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Users,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { PressableScale } from '@/components/PressableScale';
import { ProgressRing } from '@/components/Progress';
import { SectionHeader } from '@/components/SectionHeader';
import { EmptyState } from '@/components/States';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore, type NewGoalInput } from '@/stores/sankalp-store';
import { useEntering } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { JapCounter } from './JapCounter';
import { JapHistory } from './JapHistory';
import { MonthCalendar } from './MonthCalendar';
import { EditGoalControl } from './EditGoalControl';
import { ReminderControl } from './ReminderControl';
import { sankalpRepository } from './sankalp-repository';
import { type Cadence, type GoalDefinition, type GoalKind } from './sankalp-logic';

export const PERIOD_KEY: Record<Cadence, string> = {
  daily: 'sankalp.periodDaily',
  weekly: 'sankalp.periodWeekly',
  monthly: 'sankalp.periodMonthly',
  once: 'sankalp.periodOnce',
};

/** Refresh the store whenever a Sankalp screen gains focus (handles day rollover, restarts). */
export function useRefreshOnFocus() {
  const refresh = useSankalpStore((s) => s.refresh);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
}

export function unitLabel(t: (k: string) => string, goal: Pick<GoalDefinition, 'unit'>): string {
  return t(`sankalp.units.${goal.unit}`);
}

/** ---------- Dashboard ---------- */

function GoalCard({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useSankalpStore((s) => s.progress[goal.id]);
  const log = useSankalpStore((s) => s.log);
  const toast = useToast();
  if (!progress) return null;
  const unit = unitLabel(t, goal);
  const inactive = goal.status !== 'active';

  const quick = async () => {
    haptic.light();
    if (!(await log(goal.id, 1, 'manual'))) toast.show(t('sankalp.saveError'), 'error');
  };

  return (
    <SpiritualCard
      tone={progress.done ? 'tinted' : 'plain'}
      onPress={() => router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } })}
      accessibilityLabel={t('sankalp.progressLabel', {
        name: goal.title,
        total: progress.total,
        target: progress.target,
        unit,
      })}
    >
      <View style={styles.cardRow}>
        <ProgressRing
          value={progress.fraction}
          size={64}
          strokeWidth={7}
          label={goal.title}
          centerText={progress.done ? '✓' : `${Math.round(progress.fraction * 100)}%`}
        />
        <View style={styles.grow}>
          <AppText variant="bodyLarge" weight="semibold" numberOfLines={2}>
            {goal.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t(PERIOD_KEY[goal.cadence])} ·{' '}
            {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
          </AppText>
          {inactive ? (
            <View style={styles.pillRow}>
              <StatusPill
                label={t(goal.status === 'paused' ? 'sankalp.paused' : 'sankalp.archived')}
                tone="neutral"
              />
            </View>
          ) : progress.done ? (
            <View style={styles.pillRow}>
              <StatusPill label={t('sankalp.completed')} tone="success" />
            </View>
          ) : null}
        </View>
      </View>
      {!inactive && !goal.isJap && !progress.done ? (
        <View style={styles.quick}>
          <SecondaryButton
            size="sm"
            label={goal.kind === 'binary' ? t('sankalp.markDone') : t('sankalp.addOne')}
            onPress={() => void quick()}
          />
        </View>
      ) : null}
    </SpiritualCard>
  );
}

export function SankalpHomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const goals = useSankalpStore((s) => s.goals);
  const { colors } = useTheme();
  const enter = useEntering();
  useRefreshOnFocus();

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('modules.sankalp.name')} path={t('nav.home')} icon={Flower2} trailing={<GuideHelpButton tourId="sankalp" />} />
      <GuideOffer tourId="sankalp" />
      <TourTarget id="sankalp.note" style={styles.note}>
        <AppText variant="small" color="textSecondary">
          {t('sankalp.privacyNote')}
        </AppText>
      </TourTarget>
      <TourTarget id="sankalp.list">
      {goals.length === 0 ? (
        <SpiritualCard tone="accent" style={styles.empty}>
          <Art name="lotus" width={120} />
          <AppText variant="subtitle" align="center" accessibilityRole="header">
            {t('sankalp.emptyTitle')}
          </AppText>
          <AppText color="textSecondary" align="center">
            {t('sankalp.emptyBody')}
          </AppText>
        </SpiritualCard>
      ) : (
        <View style={styles.list}>
          {goals.map((g, i) => (
            <Animated.View key={g.id} entering={enter(i)}>
              <GoalCard goal={g} />
            </Animated.View>
          ))}
        </View>
      )}
      </TourTarget>
      <TourTarget id="sankalp.new" style={styles.cta}>
        <PrimaryButton
          label={t('sankalp.newCta')}
          icon={<Plus size={22} color={colors.onPrimary} />}
          onPress={() => router.push('/sankalp/new')}
        />
      </TourTarget>
    </AppScreen>
  );
}

/** ---------- Create ---------- */

export interface Template {
  icon: LucideIcon;
  key: 'tplJap' | 'tplReading' | 'tplSatsang' | 'tplSeva' | 'tplCustom';
  kind: GoalKind;
  target: number;
  cadence: Cadence;
  isJap: boolean;
}

export const TEMPLATES: readonly Template[] = [
  { icon: Flower2, key: 'tplJap', kind: 'count', target: 108, cadence: 'daily', isJap: true },
  {
    icon: BookOpen,
    key: 'tplReading',
    kind: 'duration',
    target: 15,
    cadence: 'daily',
    isJap: false,
  },
  { icon: Users, key: 'tplSatsang', kind: 'binary', target: 1, cadence: 'weekly', isJap: false },
  {
    icon: HeartHandshake,
    key: 'tplSeva',
    kind: 'binary',
    target: 1,
    cadence: 'monthly',
    isJap: false,
  },
  { icon: Pencil, key: 'tplCustom', kind: 'count', target: 1, cadence: 'daily', isJap: false },
];

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.primarySoft,
        },
      ]}
    >
      <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'primary'}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export function NewSankalpScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const createGoal = useSankalpStore((s) => s.createGoal);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<GoalKind>('count');
  const [target, setTarget] = useState('1');
  const [cadence, setCadence] = useState<Cadence>('daily');
  const [isJap, setIsJap] = useState(false);
  // SAN-06: opt in to automatic credit from completed Yatra journeys (count goals only)
  const [creditYatra, setCreditYatra] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; target?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  // Guided flow: pick a template first; options beyond name and target stay hidden until asked for.
  const [step, setStep] = useState<'pick' | 'confirm'>('pick');
  const [customise, setCustomise] = useState(false);
  const [picked, setPicked] = useState<Template | null>(null);

  const apply = (tpl: Template) => {
    setPicked(tpl);
    setStep('confirm');
    setCustomise(tpl.key === 'tplCustom');
    setName(tpl.key === 'tplCustom' ? '' : t(`sankalp.${tpl.key}`));
    setKind(tpl.kind);
    setTarget(String(tpl.target));
    setCadence(tpl.cadence);
    setIsJap(tpl.isJap);
    setErrors({});
  };

  const submit = async () => {
    setSaving(true);
    const input: NewGoalInput = {
      title: name,
      kind,
      unit: isJap ? 'jap' : creditYatra && kind === 'count' ? 'journeys' : kind === 'duration' ? 'minutes' : 'times',
      target: Number(target || '0'),
      cadence,
      isJap,
      ...(creditYatra && kind === 'count' && !isJap ? { creditSource: 'yatra' as const } : {}),
    };
    const result = await createGoal(input);
    setSaving(false);
    if (result.ok) {
      haptic.success();
      router.replace({ pathname: '/sankalp/[id]', params: { id: result.id } });
      return;
    }
    if ('issues' in result) {
      setErrors({
        name: result.issues.some((i) => i.field === 'title') ? t('sankalp.errName') : undefined,
        target: result.issues.some((i) => i.field === 'target')
          ? t('sankalp.errTarget')
          : undefined,
      });
    } else {
      setErrors({ form: t('sankalp.errStorage') });
    }
  };

  const kinds: [GoalKind, string][] = [
    ['count', t('sankalp.kindCount')],
    ['duration', t('sankalp.kindDuration')],
    ['binary', t('sankalp.kindBinary')],
  ];
  const cadences: [Cadence, string][] = [
    ['daily', t('sankalp.cadDaily')],
    ['weekly', t('sankalp.cadWeekly')],
    ['monthly', t('sankalp.cadMonthly')],
    ['once', t('sankalp.cadOnce')],
  ];

  const PickedIcon = picked?.icon;
  const cadenceLabel = cadences.find(([c]) => c === cadence)?.[1] ?? '';

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('sankalp.formTitle')} />

      {step === 'pick' ? (
        <View style={styles.form}>
          <View style={styles.group}>
            <AppText variant="subtitle" accessibilityRole="header">
              {t('ui.sankalpPickTitle')}
            </AppText>
            <AppText variant="small" color="textSecondary">
              {t('ui.sankalpPickHint')}
            </AppText>
          </View>
          <TourTarget id="sankalp.templates">
            <ListGroup>
              {TEMPLATES.map((tpl) => (
                <ListRow
                  key={tpl.key}
                  icon={tpl.icon}
                  title={t(`sankalp.${tpl.key}`)}
                  onPress={() => apply(tpl)}
                />
              ))}
            </ListGroup>
          </TourTarget>
        </View>
      ) : (
        <View style={styles.form}>
          <SpiritualCard tone="tinted" style={styles.picked}>
            {PickedIcon ? <PickedIcon size={22} color={colors.primary} strokeWidth={2} /> : null}
            <View style={styles.grow}>
              <AppText variant="bodyLarge" numberOfLines={2}>
                {picked && picked.key !== 'tplCustom' ? t(`sankalp.${picked.key}`) : t('sankalp.tplCustom')}
              </AppText>
              <AppText variant="small" color="textSecondary">
                {cadenceLabel}
              </AppText>
            </View>
            <GhostButton label={t('common.back')} onPress={() => setStep('pick')} />
          </SpiritualCard>

          <FormInput
            label={t('sankalp.fieldName')}
            value={name}
            onChangeText={setName}
            maxLength={120}
            error={errors.name}
          />

          {kind !== 'binary' ? (
            <FormInput
              label={t('sankalp.fieldTarget')}
              value={target}
              onChangeText={setTarget}
              numeric
              maxLength={10}
              error={errors.target}
            />
          ) : null}

          <GhostButton
            label={customise ? t('ui.sankalpHideOptions') : t('ui.sankalpCustomise')}
            onPress={() => setCustomise((v) => !v)}
            accessibilityHint={t('sankalp.fieldKind')}
          />

          {customise ? (
            <View style={styles.form}>
              <View style={styles.group} accessibilityRole="radiogroup">
                <AppText variant="small" weight="semibold" color="textSecondary">
                  {t('sankalp.fieldKind')}
                </AppText>
                <View style={styles.chips}>
                  {kinds.map(([k, label]) => (
                    <Chip
                      key={k}
                      label={label}
                      selected={kind === k}
                      onPress={() => {
                        setKind(k);
                        if (k === 'binary') setTarget('1');
                        if (k === 'binary') setIsJap(false);
                        if (k !== 'count') setCreditYatra(false);
                      }}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.group} accessibilityRole="radiogroup">
                <AppText variant="small" weight="semibold" color="textSecondary">
                  {t('sankalp.fieldCadence')}
                </AppText>
                <View style={styles.chips}>
                  {cadences.map(([c, label]) => (
                    <Chip key={c} label={label} selected={cadence === c} onPress={() => setCadence(c)} />
                  ))}
                </View>
              </View>

              {kind === 'count' ? (
                <View style={styles.chips}>
                  <Chip
                    label={t('sankalp.japSwitch')}
                    selected={isJap}
                    onPress={() => {
                      setIsJap((v) => !v);
                      setCreditYatra(false);
                    }}
                  />
                  {!isJap ? (
                    <Chip
                      label={t('ui.sankalpYatraLink')}
                      selected={creditYatra}
                      onPress={() => setCreditYatra((v) => !v)}
                    />
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          {errors.form ? (
            <AppText color="error" accessibilityLiveRegion="polite">
              {errors.form}
            </AppText>
          ) : null}
          <PrimaryButton label={t('sankalp.save')} onPress={() => void submit()} loading={saving} />
        </View>
      )}
    </AppScreen>
  );
}

/** ---------- Detail ---------- */

export function SankalpDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goal = useSankalpStore((s) => s.goals.find((g) => g.id === id));
  const progress = useSankalpStore((s) => (id ? s.progress[id] : undefined));
  const loading = useSankalpStore((s) => s.loading);
  const { log, undoLast, setStatus, deleteGoal } = useSankalpStore.getState();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [amount, setAmount] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lifetime, setLifetime] = useState(0);
  useRefreshOnFocus();

  const total = progress?.total;
  useEffect(() => {
    if (!ownerId || !id) return;
    let cancelled = false;
    void sankalpRepository.lifetimeTotal(ownerId, id).then((value) => {
      if (!cancelled) setLifetime(value);
    });
    return () => {
      cancelled = true;
    };
  }, [ownerId, id, total]);

  if (!goal || !progress) {
    return (
      <AppScreen edges={['top', 'bottom']}>
        <AppHeader title={t('modules.sankalp.name')} icon={Flower2} />
        {loading ? null : <EmptyState icon={Flower2} title={t('sankalp.notFound')} body="" />}
      </AppScreen>
    );
  }

  const active = goal.status === 'active';
  const unit = unitLabel(t, goal);
  // The Naam Jap page (name, glowing button, stats, history) replaces the plain progress card for an active jap goal.
  const japPage = active && goal.isJap;

  const add = async (n: number) => {
    haptic.light();
    if (!(await log(goal.id, n, 'manual'))) toast.show(t('sankalp.saveError'), 'error');
  };
  const doUndo = async () => {
    if (!(await undoLast(goal.id))) toast.show(t('sankalp.nothingToUndo'));
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={goal.title} />

      {japPage ? null : (
      <SpiritualCard tone={progress.done ? 'tinted' : 'accent'} style={styles.center}>
        <ProgressRing
          value={progress.fraction}
          size={136}
          strokeWidth={12}
          label={t('sankalp.progressLabel', {
            name: goal.title,
            total: progress.total,
            target: progress.target,
            unit,
          })}
          centerText={`${progress.total}`}
        />
        <AppText weight="semibold" align="center">
          {t(PERIOD_KEY[goal.cadence])} ·{' '}
          {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
        </AppText>
        {progress.done ? <StatusPill label={t('sankalp.completed')} tone="success" /> : null}
      </SpiritualCard>
      )}

      {!active ? (
        <SpiritualCard tone="accent">
          <AppText color="textSecondary">{t('sankalp.pausedNote')}</AppText>
        </SpiritualCard>
      ) : goal.isJap ? (
        <JapCounter goalId={goal.id} goalTitle={goal.title} total={progress.total} lifetime={lifetime} />
      ) : goal.kind === 'binary' ? (
        <PrimaryButton
          label={progress.done ? t('sankalp.doneToday') : t('sankalp.markDone')}
          disabled={progress.done}
          onPress={() => void add(1)}
        />
      ) : (
        <SpiritualCard>
          <SectionHeader title={t('sankalp.logTitle')} />
          <View style={styles.chips}>
            {[1, 5, 10].map((n) => (
              <SecondaryButton
                key={n}
                label={`+${n}`}
                onPress={() => void add(n)}
                style={styles.quickBtn}
              />
            ))}
          </View>
          <View style={styles.amountRow}>
            <View style={styles.grow}>
              <FormInput
                label={t('sankalp.logAmount')}
                value={amount}
                onChangeText={setAmount}
                numeric
                maxLength={6}
              />
            </View>
            <PrimaryButton
              label={t('sankalp.logAdd')}
              disabled={!amount || Number(amount) <= 0}
              onPress={() => {
                const n = Number(amount);
                setAmount('');
                void add(n);
              }}
            />
          </View>
        </SpiritualCard>
      )}

      {active && !goal.isJap ? (
        <SecondaryButton
          label={t('sankalp.undo')}
          size="sm"
          onPress={() => void doUndo()}
          style={styles.gapTop}
        />
      ) : null}

      <View style={styles.gapTop} />
      <SectionHeader
        title={t('sankalp.historyTitle')}
        subtitle={japPage ? undefined : t('sankalp.lifetime', { total: lifetime })}
      />
      {japPage ? <JapHistory goalId={goal.id} timezone={goal.timezone} total={progress.total} unit={unit} /> : null}
      <SpiritualCard>
        <MonthCalendar goal={goal} />
      </SpiritualCard>
      <AppText variant="small" color="textSecondary" style={styles.gapTop}>
        {t('sankalp.missedNote')}
      </AppText>

      <View style={styles.actions}>
        <ListGroup>
          {goal.status !== 'archived' ? <EditGoalControl goal={goal} /> : null}
          {goal.status !== 'archived' ? <ReminderControl goal={goal} /> : null}
          {goal.status !== 'archived' ? (
            <ListRow
              icon={goal.status === 'paused' ? Play : Pause}
              title={goal.status === 'paused' ? t('sankalp.resume') : t('sankalp.pause')}
              onPress={() =>
                void setStatus(goal.id, goal.status === 'paused' ? 'active' : 'paused')
              }
            />
          ) : (
            <ListRow
              icon={Play}
              title={t('sankalp.resume')}
              onPress={() => void setStatus(goal.id, 'active')}
            />
          )}
          {goal.status !== 'archived' ? (
            <ListRow
              icon={Archive}
              title={t('sankalp.archive')}
              onPress={() => void setStatus(goal.id, 'archived')}
            />
          ) : null}
          <ListRow
            icon={Trash2}
            title={t('sankalp.delete')}
            destructive
            onPress={() => setConfirmDelete(true)}
          />
        </ListGroup>
      </View>

      <ConfirmationDialog
        visible={confirmDelete}
        title={t('sankalp.confirmDeleteTitle')}
        message={t('sankalp.confirmDeleteBody')}
        confirmLabel={t('sankalp.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          if (await deleteGoal(goal.id)) router.back();
          else toast.show(t('sankalp.saveError'), 'error');
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  note: { marginBottom: spacing.lg },
  list: { gap: spacing.md, marginBottom: spacing.lg },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  cta: { marginTop: spacing.lg },
  pillRow: { flexDirection: 'row', marginTop: spacing.xs },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  quick: { marginTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  picked: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chip: {
    minHeight: 44,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  form: { gap: spacing.lg, marginTop: spacing.lg },
  group: { gap: spacing.sm },
  center: {
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
    paddingVertical: spacing.xl,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  quickBtn: { minWidth: 72 },
  gapTop: { marginTop: spacing.lg },
  actions: { marginTop: spacing.xl },
});
