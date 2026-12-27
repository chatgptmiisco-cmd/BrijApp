import { useLocalSearchParams, useRouter } from 'expo-router';
import { Archive, ArrowLeft, Bell, CircleCheck, Flower2, Pause, Play, Plus, Trash2, Undo2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { ProgressRing, SkeletonLoader } from '@/components/Progress';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { haptic } from '@/core/haptics';
import { isAvailable } from '@/core/native/optional-modules';
import { GuideHelpButton } from '@/features/guide/GuideHelpButton';
import { GuideOffer } from '@/features/guide/GuideOffer';
import { TourTarget } from '@/features/guide/TourTarget';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { Grid } from '@/web/ui/Grid';
import { Panel } from '@/web/ui/Panel';
import { Reveal } from '@/web/ui/Reveal';
import { SectionHead } from '@/web/ui/SectionHead';
import { WebButton } from '@/web/ui/WebButton';
import { WebChoice, WebToggle } from '@/web/ui/WebChoice';
import { WebEmpty } from '@/web/ui/WebEmpty';
import { WebPage } from '@/web/ui/WebPage';
import { WebPageHead } from '@/web/ui/WebPageHead';
import { WebPressable } from '@/web/ui/WebPressable';
import { WebStat } from '@/web/ui/WebStat';
import { useBreakpoint } from '@/web/ui/breakpoints';
import { track } from '@/web/ui/tracking';
import { EditGoalControl } from './EditGoalControl';
import { JapCounter } from './JapCounter';
import { JapHistory } from './JapHistory';
import { MonthCalendar } from './MonthCalendar';
import { ReminderControl } from './ReminderControl';
import { PERIOD_KEY, TEMPLATES, useRefreshOnFocus, unitLabel, type Template } from './SankalpScreens';
import { buildNewGoalInput, goalFormErrors } from './goal-form';
import { type Cadence, type GoalDefinition, type GoalKind } from './sankalp-logic';
import { sankalpRepository } from './sankalp-repository';

/** Reminders cannot be scheduled in a browser: say so instead of showing a control that cannot work. */
function RemindersNote() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Panel padding={20} style={styles.reminderNote}>
      <View style={[styles.disc, { backgroundColor: colors.primarySoft }]}>
        <Bell size={20} color={colors.primary} />
      </View>
      <View style={styles.flex}>
        <AppText display variant="subtitle" color="heading">
          {t('web.sankalp.reminderTitle')}
        </AppText>
        <AppText variant="small" serif color="textSecondary" style={styles.top}>
          {t('web.sankalp.reminderBody')}
        </AppText>
      </View>
    </Panel>
  );
}

/* ------------------------------------------------------------------------------------------ dashboard */

function GoalTile({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const progress = useSankalpStore((s) => s.progress[goal.id]);
  const log = useSankalpStore((s) => s.log);
  if (!progress) return null;
  const unit = unitLabel(t, goal);
  const inactive = goal.status !== 'active';

  const quick = async () => {
    haptic.light();
    if (!(await log(goal.id, 1, 'manual'))) toast.show(t('sankalp.saveError'), 'error');
  };

  return (
    <Panel padding={22} style={styles.tile}>
      <WebPressable
        accessibilityRole="link"
        accessibilityLabel={t('sankalp.progressLabel', { name: goal.title, total: progress.total, target: progress.target, unit })}
        onPress={() => router.push({ pathname: '/sankalp/[id]', params: { id: goal.id } })}
        style={({ hovered, focused }) => [
          styles.tileMain,
          hovered && { backgroundColor: colors.primarySoft },
          { transitionProperty: 'background-color', transitionDuration: '140ms' } as never,
          focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
        ]}
      >
        <ProgressRing value={progress.fraction} size={84} strokeWidth={8} label={goal.title} centerText={progress.done ? '✓' : `${Math.round(progress.fraction * 100)}%`} />
        <View style={styles.flex}>
          <AppText display variant="subtitle" color="heading" numberOfLines={2}>
            {goal.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {t(PERIOD_KEY[goal.cadence])} · {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
          </AppText>
          {inactive ? (
            <View style={styles.pillRow}>
              <StatusPill label={t(goal.status === 'paused' ? 'sankalp.paused' : 'sankalp.archived')} tone="neutral" />
            </View>
          ) : progress.done ? (
            <View style={styles.pillRow}>
              <StatusPill label={t('sankalp.completed')} tone="success" />
            </View>
          ) : null}
        </View>
      </WebPressable>
      {!inactive && !goal.isJap && !progress.done ? (
        <WebButton kind="quiet" icon={CircleCheck} label={goal.kind === 'binary' ? t('sankalp.markDone') : t('sankalp.addOne')} onPress={() => void quick()} />
      ) : null}
    </Panel>
  );
}

export function SankalpHomeWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isMobile, columns } = useBreakpoint();
  const goals = useSankalpStore((s) => s.goals);
  const progress = useSankalpStore((s) => s.progress);
  const loading = useSankalpStore((s) => s.loading);
  useRefreshOnFocus();
  const active = goals.filter((g) => g.status === 'active');
  const other = goals.filter((g) => g.status !== 'active');
  const doneCount = active.filter((g) => progress[g.id]?.done).length;
  const cols = isMobile ? 1 : Math.min(columns, 3);

  return (
    <WebPage>
      <WebPageHead
        kicker={t('web.sankalp.kicker')}
        title={t('modules.sankalp.name')}
        lead={t('web.sankalp.homeLead')}
        actions={
          <>
            <GuideHelpButton tourId="sankalp" />
            <TourTarget id="sankalp.new">
              <WebButton icon={Plus} label={t('sankalp.newCta')} onPress={() => router.push('/sankalp/new')} />
            </TourTarget>
          </>
        }
      />
      <GuideOffer tourId="sankalp" />
      <TourTarget id="sankalp.note">
        <AppText variant="small" color="textSecondary">
          {t('web.sankalp.privacy')}
        </AppText>
      </TourTarget>

      {loading && goals.length === 0 ? (
        <View accessibilityLabel={t('web.sankalp.loading')} style={styles.skeletons}>
          <SkeletonLoader height={140} borderRadius={24} />
          <SkeletonLoader height={140} borderRadius={24} />
        </View>
      ) : goals.length === 0 ? (
        <WebEmpty icon={Flower2} title={t('sankalp.emptyTitle')} body={t('sankalp.emptyBody')} actionLabel={t('sankalp.newCta')} onAction={() => router.push('/sankalp/new')} />
      ) : (
        <>
          <Reveal>
            <Grid columns={isMobile ? 2 : 3} gap={16}>
              <WebStat icon={Flower2} label={t('web.sankalp.statActive')} value={String(active.length)} />
              <WebStat icon={CircleCheck} label={t('web.sankalp.statDone')} value={`${doneCount} / ${active.length}`} />
              {isMobile ? <View /> : <WebStat label={t('web.sankalp.statTotal')} value={String(goals.length)} />}
            </Grid>
          </Reveal>
          <TourTarget id="sankalp.list">
            <View style={styles.block}>
              <SectionHead kicker={t('web.sankalp.kicker')} title={t('web.sankalp.activeHeading')} />
              {active.length === 0 ? (
                <AppText color="textSecondary">{t('sankalp.emptyBody')}</AppText>
              ) : (
                <Grid columns={cols} gap={20}>
                  {active.map((g) => (
                    <GoalTile key={g.id} goal={g} />
                  ))}
                </Grid>
              )}
            </View>
          </TourTarget>
          {other.length > 0 ? (
            <View style={styles.block}>
              <SectionHead title={t('web.sankalp.otherHeading')} />
              <Grid columns={cols} gap={20}>
                {other.map((g) => (
                  <GoalTile key={g.id} goal={g} />
                ))}
              </Grid>
            </View>
          ) : null}
        </>
      )}
      {isAvailable('notifications') ? null : <RemindersNote />}
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ create */

export function NewSankalpWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { isWide } = useBreakpoint();
  const createGoal = useSankalpStore((s) => s.createGoal);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<GoalKind>('count');
  const [target, setTarget] = useState('1');
  const [cadence, setCadence] = useState<Cadence>('daily');
  const [isJap, setIsJap] = useState(false);
  const [creditYatra, setCreditYatra] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; target?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [customise, setCustomise] = useState(false);
  const [picked, setPicked] = useState<Template | null>(null);

  const apply = (tpl: Template) => {
    setPicked(tpl);
    setCustomise(tpl.key === 'tplCustom');
    setName(tpl.key === 'tplCustom' ? '' : t(`sankalp.${tpl.key}`));
    setKind(tpl.kind);
    setTarget(String(tpl.target));
    setCadence(tpl.cadence);
    setIsJap(tpl.isJap);
    setCreditYatra(false);
    setErrors({});
  };

  const submit = async () => {
    setSaving(true);
    const input = buildNewGoalInput({ name, kind, target, cadence, isJap, creditYatra });
    const result = await createGoal(input);
    setSaving(false);
    if (result.ok) {
      haptic.success();
      router.replace({ pathname: '/sankalp/[id]', params: { id: result.id } });
      return;
    }
    const failure = goalFormErrors(result);
    setErrors({
      name: failure.name ? t('sankalp.errName') : undefined,
      target: failure.target ? t('sankalp.errTarget') : undefined,
      form: failure.form ? t('sankalp.errStorage') : undefined,
    });
  };

  const kinds = (['count', 'duration', 'binary'] as const).map((k) => ({ key: k, label: t(`sankalp.kind${k === 'count' ? 'Count' : k === 'duration' ? 'Duration' : 'Binary'}`) }));
  const cadences = (['daily', 'weekly', 'monthly', 'once'] as const).map((c) => ({ key: c, label: t(`sankalp.cad${c === 'daily' ? 'Daily' : c === 'weekly' ? 'Weekly' : c === 'monthly' ? 'Monthly' : 'Once'}`) }));

  const templates = (
    <View style={styles.templates}>
      <AppText display variant="title" color="heading" role="heading" aria-level={2}>
        {t('ui.sankalpPickTitle')}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {t('ui.sankalpPickHint')}
      </AppText>
      <TourTarget id="sankalp.templates">
        <View accessibilityRole="radiogroup" accessibilityLabel={t('ui.sankalpPickTitle')} style={styles.templateList}>
          {TEMPLATES.map((tpl) => {
            const on = picked?.key === tpl.key;
            const Icon = tpl.icon;
            return (
              <WebPressable
                key={tpl.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: on, selected: on }}
                accessibilityLabel={t(`sankalp.${tpl.key}`)}
                onPress={() => apply(tpl)}
                style={({ hovered, focused }) => [
                  styles.template,
                  { backgroundColor: on ? colors.primarySoft : hovered ? colors.accentSoft : colors.card, borderColor: on ? colors.primary : colors.separator },
                  { transitionProperty: 'background-color, border-color', transitionDuration: '140ms' } as never,
                  focused && ({ outline: `3px solid ${colors.accent}`, outlineOffset: 2 } as never),
                ]}
              >
                <View style={[styles.disc, { backgroundColor: on ? colors.primary : colors.primarySoft }]}>
                  <Icon size={20} color={on ? colors.onPrimary : colors.primary} />
                </View>
                <AppText display variant="subtitle" color="heading" style={styles.flex}>
                  {t(`sankalp.${tpl.key}`)}
                </AppText>
              </WebPressable>
            );
          })}
        </View>
      </TourTarget>
    </View>
  );

  const form = picked ? (
    <Panel padding={28} style={styles.form}>
      <AppText display variant="title" color="heading" role="heading" aria-level={2}>
        {t('web.sankalp.formHeading')}
      </AppText>
      <FormInput label={t('sankalp.fieldName')} value={name} onChangeText={setName} maxLength={120} error={errors.name} />
      {kind !== 'binary' ? <FormInput label={t('sankalp.fieldTarget')} value={target} onChangeText={setTarget} numeric maxLength={10} error={errors.target} /> : null}
      <WebButton kind="quiet" label={customise ? t('ui.sankalpHideOptions') : t('ui.sankalpCustomise')} onPress={() => setCustomise((v) => !v)} accessibilityLabel={`${customise ? t('ui.sankalpHideOptions') : t('ui.sankalpCustomise')}. ${t('sankalp.fieldKind')}`} />
      {customise ? (
        <View style={styles.form}>
          <View style={styles.group}>
            <AppText variant="small" weight="semibold" color="textSecondary">
              {t('sankalp.fieldKind')}
            </AppText>
            <WebChoice
              label={t('sankalp.fieldKind')}
              items={kinds}
              value={kind}
              onChange={(k) => {
                setKind(k);
                if (k === 'binary') {
                  setTarget('1');
                  setIsJap(false);
                }
                if (k !== 'count') setCreditYatra(false);
              }}
            />
          </View>
          <View style={styles.group}>
            <AppText variant="small" weight="semibold" color="textSecondary">
              {t('sankalp.fieldCadence')}
            </AppText>
            <WebChoice label={t('sankalp.fieldCadence')} items={cadences} value={cadence} onChange={setCadence} />
          </View>
          {kind === 'count' ? (
            <View style={styles.chips}>
              <WebToggle
                label={t('sankalp.japSwitch')}
                on={isJap}
                onChange={(v) => {
                  setIsJap(v);
                  setCreditYatra(false);
                }}
              />
              {!isJap ? <WebToggle label={t('ui.sankalpYatraLink')} on={creditYatra} onChange={setCreditYatra} /> : null}
            </View>
          ) : null}
        </View>
      ) : null}
      {errors.form ? (
        <AppText color="error" accessibilityLiveRegion="polite">
          {errors.form}
        </AppText>
      ) : null}
      <WebButton label={t('sankalp.save')} onPress={() => void submit()} disabled={saving} />
    </Panel>
  ) : (
    <WebEmpty icon={Flower2} title={t('web.sankalp.formEmptyTitle')} body={t('web.sankalp.formEmptyBody')} />
  );

  return (
    <WebPage maxWidth={1040}>
      <WebPageHead kicker={t('web.sankalp.newKicker')} title={t('sankalp.formTitle')} lead={t('web.sankalp.newLead')} />
      <Reveal>
        {isWide ? (
          <View style={styles.cols}>
            <View style={styles.templatesCol}>{templates}</View>
            <View style={styles.flex}>{form}</View>
          </View>
        ) : (
          <View style={styles.stack}>
            {templates}
            {form}
          </View>
        )}
      </Reveal>
    </WebPage>
  );
}

/* ------------------------------------------------------------------------------------------ detail */

export function SankalpDetailWebScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { isWide, isMobile } = useBreakpoint();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goal = useSankalpStore((s) => s.goals.find((g) => g.id === id));
  const progress = useSankalpStore((s) => (id ? s.progress[id] : undefined));
  const loading = useSankalpStore((s) => s.loading);
  const { log, undoLast, setStatus, deleteGoal } = useSankalpStore.getState();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [amount, setAmount] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lifetime, setLifetime] = useState(0);
  const [japWidth, setJapWidth] = useState(0);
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
      <WebPage maxWidth={780}>
        {loading ? (
          <View accessibilityLabel={t('web.sankalp.loading')}>
            <SkeletonLoader height={260} borderRadius={24} />
          </View>
        ) : (
          <WebEmpty icon={Flower2} title={t('sankalp.notFound')} actionLabel={t('web.sankalp.notFoundBack')} onAction={() => router.replace('/sankalp')} />
        )}
      </WebPage>
    );
  }

  const active = goal.status === 'active';
  const unit = unitLabel(t, goal);
  const japPage = active && goal.isJap;

  const add = async (n: number) => {
    haptic.light();
    if (!(await log(goal.id, n, 'manual'))) toast.show(t('sankalp.saveError'), 'error');
  };
  const doUndo = async () => {
    if (!(await undoLast(goal.id))) toast.show(t('sankalp.nothingToUndo'));
  };

  const counter = (
    <Panel padding={isMobile ? 18 : 32} style={styles.counter}>
      <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
        {t('web.sankalp.counterHeading').toUpperCase()}
      </AppText>
      {japPage ? null : (
        <>
          <ProgressRing
            value={progress.fraction}
            size={isMobile ? 150 : 190}
            strokeWidth={14}
            label={t('sankalp.progressLabel', { name: goal.title, total: progress.total, target: progress.target, unit })}
            centerText={`${progress.total}`}
          />
          <AppText weight="semibold" align="center">
            {t(PERIOD_KEY[goal.cadence])} · {t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })}
          </AppText>
          {progress.done ? <StatusPill label={t('sankalp.completed')} tone="success" /> : null}
        </>
      )}
      {!active ? (
        <AppText color="textSecondary" align="center">
          {t('sankalp.pausedNote')}
        </AppText>
      ) : goal.isJap ? (
        <>
          <View style={styles.japBox} onLayout={(e) => setJapWidth(Math.floor(e.nativeEvent.layout.width))}>
            <JapCounter goalId={goal.id} goalTitle={goal.title} total={progress.total} lifetime={lifetime} maxSize={japWidth > 0 ? Math.max(200, japWidth - 48) : undefined} />
          </View>
          <AppText variant="caption" color="textSecondary" align="center">
            {t('web.sankalp.japKeyboard')}
          </AppText>
        </>
      ) : goal.kind === 'binary' ? (
        <WebButton icon={CircleCheck} label={progress.done ? t('sankalp.doneToday') : t('sankalp.markDone')} disabled={progress.done} onPress={() => void add(1)} />
      ) : (
        <View style={styles.logBox}>
          <AppText display variant="subtitle" color="heading" role="heading" aria-level={2}>
            {t('sankalp.logTitle')}
          </AppText>
          <View style={styles.chips}>
            {[1, 5, 10].map((n) => (
              <WebButton key={n} kind="quiet" label={`+${n}`} onPress={() => void add(n)} />
            ))}
          </View>
          <View style={styles.amountRow}>
            <View style={styles.flex}>
              <FormInput label={t('sankalp.logAmount')} value={amount} onChangeText={setAmount} numeric maxLength={6} />
            </View>
            <WebButton
              label={t('sankalp.logAdd')}
              disabled={!amount || Number(amount) <= 0}
              onPress={() => {
                const n = Number(amount);
                setAmount('');
                void add(n);
              }}
            />
          </View>
        </View>
      )}
      {active && !goal.isJap ? <WebButton kind="quiet" icon={Undo2} label={t('sankalp.undo')} onPress={() => void doUndo()} /> : null}
    </Panel>
  );

  const side = (
    <View style={styles.side}>
      <Grid columns={2} gap={14}>
        <WebStat label={t('web.sankalp.counterHeading')} value={String(progress.total)} />
        <WebStat label={t('web.sankalp.lifetimeLabel')} value={String(lifetime)} />
      </Grid>
      <Panel padding={20} style={styles.sidePanel}>
        <AppText display variant="subtitle" color="heading" role="heading" aria-level={2}>
          {t('web.sankalp.calendarHeading')}
        </AppText>
        {japPage ? <JapHistory goalId={goal.id} timezone={goal.timezone} total={progress.total} unit={unit} /> : null}
        <MonthCalendar goal={goal} />
        <AppText variant="small" color="textSecondary">
          {t('sankalp.missedNote')}
        </AppText>
      </Panel>
      <Panel padding={8} style={styles.sidePanel}>
        <View style={styles.manageHead}>
          <AppText variant="caption" weight="bold" color="textSecondary" style={{ letterSpacing: track(2) }}>
            {t('web.sankalp.manageHeading').toUpperCase()}
          </AppText>
        </View>
        <ListGroup>
          {goal.status !== 'archived' ? <EditGoalControl goal={goal} /> : null}
          {goal.status !== 'archived' ? (
            isAvailable('notifications') ? <ReminderControl goal={goal} /> : <ListRow icon={Bell} title={t('ui.reminderTitle')} subtitle={t('web.sankalp.reminderRow')} />
          ) : null}
          {goal.status !== 'archived' ? (
            <ListRow icon={goal.status === 'paused' ? Play : Pause} title={goal.status === 'paused' ? t('sankalp.resume') : t('sankalp.pause')} onPress={() => void setStatus(goal.id, goal.status === 'paused' ? 'active' : 'paused')} />
          ) : (
            <ListRow icon={Play} title={t('sankalp.resume')} onPress={() => void setStatus(goal.id, 'active')} />
          )}
          {goal.status !== 'archived' ? <ListRow icon={Archive} title={t('sankalp.archive')} onPress={() => void setStatus(goal.id, 'archived')} /> : null}
          <ListRow icon={Trash2} title={t('sankalp.delete')} destructive onPress={() => setConfirmDelete(true)} />
        </ListGroup>
      </Panel>
    </View>
  );

  return (
    <WebPage>
      <View style={styles.crumb}>
        <WebPressable
          accessibilityRole="link"
          accessibilityLabel={t('web.sankalp.backToAll')}
          onPress={() => router.navigate('/sankalp')}
          style={({ hovered, focused }) => [styles.back, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
        >
          <ArrowLeft size={18} color={colors.primary} />
          <AppText variant="button" weight="bold" color="primary">
            {t('web.sankalp.backToAll')}
          </AppText>
        </WebPressable>
      </View>
      <WebPageHead kicker={t(PERIOD_KEY[goal.cadence])} title={goal.title} lead={t('sankalp.progressOf', { total: progress.total, target: progress.target, unit })} />
      <Reveal>
        {isWide ? (
          <View style={styles.cols}>
            <View style={styles.counterCol}>{counter}</View>
            <View style={styles.sideCol}>{side}</View>
          </View>
        ) : (
          <View style={styles.stack}>
            {counter}
            {side}
          </View>
        )}
      </Reveal>
      <ConfirmationDialog
        visible={confirmDelete}
        title={t('sankalp.confirmDeleteTitle')}
        message={t('sankalp.confirmDeleteBody')}
        confirmLabel={t('sankalp.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          if (await deleteGoal(goal.id)) router.replace('/sankalp');
          else toast.show(t('sankalp.saveError'), 'error');
        }}
      />
    </WebPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  top: { marginTop: 6 },
  disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reminderNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  skeletons: { gap: 14 },
  block: { gap: 24 },
  tile: { gap: 14 },
  tileMain: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 18, padding: 4, cursor: 'pointer' as never },
  pillRow: { flexDirection: 'row', marginTop: 6 },
  templates: { gap: 12 },
  templateList: { gap: 10 },
  template: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, cursor: 'pointer' as never },
  form: { gap: 18 },
  group: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cols: { flexDirection: 'row', gap: 28, alignItems: 'flex-start' },
  templatesCol: { width: 380, flexShrink: 0 },
  stack: { gap: 24 },
  counter: { alignItems: 'center', gap: 18, minWidth: 0, maxWidth: '100%', overflow: 'hidden' },
  japBox: { alignSelf: 'stretch', width: '100%', minWidth: 0, maxWidth: '100%', overflow: 'hidden' },
  logBox: { alignSelf: 'stretch', gap: 14 },
  amountRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  counterCol: { flex: 1.1, minWidth: 0 },
  sideCol: { flex: 1, minWidth: 0 },
  side: { gap: 18 },
  sidePanel: { gap: 14 },
  manageHead: { paddingHorizontal: 14, paddingTop: 12 },
  crumb: { flexDirection: 'row', marginBottom: -28 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, cursor: 'pointer' as never },
});
