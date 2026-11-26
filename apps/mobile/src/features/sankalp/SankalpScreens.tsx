import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Flower2, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { ProgressRing } from '@/components/Progress';
import { SectionHeader } from '@/components/SectionHeader';
import { EmptyState } from '@/components/States';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore, type NewGoalInput } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { JapCounter } from './JapCounter';
import { MonthCalendar } from './MonthCalendar';
import { sankalpRepository } from './sankalp-repository';
import { type Cadence, type GoalDefinition, type GoalKind } from './sankalp-logic';

const PERIOD_KEY: Record<Cadence, string> = {
  daily: 'sankalp.periodDaily',
  weekly: 'sankalp.periodWeekly',
  monthly: 'sankalp.periodMonthly',
  once: 'sankalp.periodOnce',
};

/** Refresh the store whenever a Sankalp screen gains focus (handles day rollover, restarts). */
function useRefreshOnFocus() {
  const refresh = useSankalpStore((s) => s.refresh);
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
}

function unitLabel(t: (k: string) => string, goal: Pick<GoalDefinition, 'unit'>): string {
  return t(`sankalp.units.${goal.unit}`);
}

/** ---------- Dashboard ---------- */

function GoalCard({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
          size={72}
          strokeWidth={8}
          label={goal.title}
          centerText={progress.done ? '✓' : `${Math.round(progress.fraction * 100)}%`}
        />
        <View style={styles.grow}>
          <AppText weight="semibold" numberOfLines={2}>
            {goal.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t(PERIOD_KEY[goal.cadence])} ·{' '}
            {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
          </AppText>
          {inactive ? (
            <AppText variant="small" weight="semibold" color="textSecondary">
              {t(goal.status === 'paused' ? 'sankalp.paused' : 'sankalp.archived')}
            </AppText>
          ) : progress.done ? (
            <AppText variant="small" weight="semibold" color="success">
              {t('sankalp.completed')}
            </AppText>
          ) : null}
        </View>
      </View>
      {!inactive && !goal.isJap && !progress.done ? (
        <View style={[styles.quick, { borderTopColor: colors.border }]}>
          <SecondaryButton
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
  useRefreshOnFocus();

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('modules.sankalp.name')} back />
      <AppText variant="small" color="textSecondary" style={styles.note}>
        {t('sankalp.privacyNote')}
      </AppText>
      {goals.length === 0 ? (
        <EmptyState icon={Flower2} title={t('sankalp.emptyTitle')} body={t('sankalp.emptyBody')} />
      ) : (
        <View style={styles.list}>
          {goals.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
        </View>
      )}
      <PrimaryButton
        label={t('sankalp.newCta')}
        icon={<Plus size={22} color="#fff" />}
        onPress={() => router.push('/sankalp/new')}
      />
    </AppScreen>
  );
}

/** ---------- Create ---------- */

interface Template {
  key: 'tplJap' | 'tplReading' | 'tplSatsang' | 'tplSeva' | 'tplCustom';
  kind: GoalKind;
  target: number;
  cadence: Cadence;
  isJap: boolean;
}

const TEMPLATES: readonly Template[] = [
  { key: 'tplJap', kind: 'count', target: 108, cadence: 'daily', isJap: true },
  { key: 'tplReading', kind: 'duration', target: 15, cadence: 'daily', isJap: false },
  { key: 'tplSatsang', kind: 'binary', target: 1, cadence: 'weekly', isJap: false },
  { key: 'tplSeva', kind: 'binary', target: 1, cadence: 'monthly', isJap: false },
  { key: 'tplCustom', kind: 'count', target: 1, cadence: 'daily', isJap: false },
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
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primary : colors.card,
        },
      ]}
    >
      <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </PressableScale>
  );
}

export function NewSankalpScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const createGoal = useSankalpStore((s) => s.createGoal);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<GoalKind>('count');
  const [target, setTarget] = useState('1');
  const [cadence, setCadence] = useState<Cadence>('daily');
  const [isJap, setIsJap] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; target?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const apply = (tpl: Template) => {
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
      unit: isJap ? 'jap' : kind === 'duration' ? 'minutes' : 'times',
      target: Number(target || '0'),
      cadence,
      isJap,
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

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('sankalp.formTitle')} back />
      <SectionHeader title={t('sankalp.templatesTitle')} />
      <View style={styles.chips}>
        {TEMPLATES.map((tpl) => (
          <Chip
            key={tpl.key}
            label={t(`sankalp.${tpl.key}`)}
            selected={false}
            onPress={() => apply(tpl)}
          />
        ))}
      </View>

      <View style={styles.form}>
        <FormInput
          label={t('sankalp.fieldName')}
          value={name}
          onChangeText={setName}
          maxLength={120}
          error={errors.name}
        />

        <View style={styles.group} accessibilityRole="radiogroup">
          <AppText variant="small" weight="semibold">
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
                }}
              />
            ))}
          </View>
        </View>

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

        <View style={styles.group} accessibilityRole="radiogroup">
          <AppText variant="small" weight="semibold">
            {t('sankalp.fieldCadence')}
          </AppText>
          <View style={styles.chips}>
            {cadences.map(([c, label]) => (
              <Chip key={c} label={label} selected={cadence === c} onPress={() => setCadence(c)} />
            ))}
          </View>
        </View>

        {kind === 'count' ? (
          <Chip
            label={t('sankalp.japSwitch')}
            selected={isJap}
            onPress={() => setIsJap((v) => !v)}
          />
        ) : null}

        {errors.form ? (
          <AppText color="error" accessibilityLiveRegion="polite">
            {errors.form}
          </AppText>
        ) : null}
        <PrimaryButton label={t('sankalp.save')} onPress={() => void submit()} loading={saving} />
      </View>
    </AppScreen>
  );
}

/** ---------- Detail ---------- */

export function SankalpDetailScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
        <AppHeader title={t('modules.sankalp.name')} back />
        {loading ? null : <EmptyState icon={Flower2} title={t('sankalp.notFound')} body="" />}
      </AppScreen>
    );
  }

  const active = goal.status === 'active';
  const unit = unitLabel(t, goal);

  const add = async (n: number) => {
    haptic.light();
    if (!(await log(goal.id, n, 'manual'))) toast.show(t('sankalp.saveError'), 'error');
  };
  const doUndo = async () => {
    if (!(await undoLast(goal.id))) toast.show(t('sankalp.nothingToUndo'));
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={goal.title} back />

      <View style={styles.center}>
        <ProgressRing
          value={progress.fraction}
          size={132}
          strokeWidth={12}
          label={t('sankalp.progressLabel', {
            name: goal.title,
            total: progress.total,
            target: progress.target,
            unit,
          })}
          centerText={`${progress.total}`}
        />
        <AppText weight="semibold">
          {t(PERIOD_KEY[goal.cadence])} ·{' '}
          {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
        </AppText>
        {progress.done ? (
          <AppText weight="semibold" color="success">
            {t('sankalp.completed')}
          </AppText>
        ) : null}
      </View>

      {!active ? (
        <SpiritualCard>
          <AppText color="textSecondary">{t('sankalp.pausedNote')}</AppText>
        </SpiritualCard>
      ) : goal.isJap ? (
        <JapCounter goalId={goal.id} total={progress.total} />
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

      {active ? (
        <SecondaryButton
          label={t('sankalp.undo')}
          onPress={() => void doUndo()}
          style={styles.gapTop}
        />
      ) : null}

      <View style={styles.gapTop} />
      <SectionHeader
        title={t('sankalp.historyTitle')}
        subtitle={t('sankalp.lifetime', { total: lifetime })}
      />
      <SpiritualCard>
        <MonthCalendar goal={goal} />
      </SpiritualCard>
      <AppText variant="small" color="textSecondary" style={styles.gapTop}>
        {t('sankalp.missedNote')}
      </AppText>

      <View style={[styles.actions, { borderTopColor: colors.border }]}>
        {goal.status !== 'archived' ? (
          <SecondaryButton
            label={goal.status === 'paused' ? t('sankalp.resume') : t('sankalp.pause')}
            onPress={() => void setStatus(goal.id, goal.status === 'paused' ? 'active' : 'paused')}
          />
        ) : (
          <SecondaryButton
            label={t('sankalp.resume')}
            onPress={() => void setStatus(goal.id, 'active')}
          />
        )}
        {goal.status !== 'archived' ? (
          <SecondaryButton
            label={t('sankalp.archive')}
            onPress={() => void setStatus(goal.id, 'archived')}
          />
        ) : null}
        <SecondaryButton label={t('sankalp.delete')} onPress={() => setConfirmDelete(true)} />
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
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  quick: { marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
  },
  form: { gap: spacing.lg, marginTop: spacing.lg },
  group: { gap: spacing.sm },
  center: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  quickBtn: { minWidth: 72 },
  gapTop: { marginTop: spacing.lg },
  actions: { gap: spacing.sm, marginTop: spacing.xl, paddingTop: spacing.lg, borderTopWidth: 1 },
});
