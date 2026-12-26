import { randomUUID } from 'expo-crypto';
import { useFocusEffect, useRouter } from 'expo-router';
import { HandHeart, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { GhostButton, PrimaryButton } from '@/components/Buttons';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState, ErrorState } from '@/components/States';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import {
  addDonation, deleteDonation, formatRupees, listDonations, parseDayMonthYear, parseRupees, toDayMonthYear, totalRupees,
  type DonationNote,
} from './donations-sql';
import { SevaHeader } from './seva-ui';

const log = createLogger('seva-donations');
const today = (): string => new Date().toISOString().slice(0, 10);
const shownDate = (iso: string): string => toDayMonthYear(iso);

/** The person's own donation notes on this phone. `null` = still reading, `'failed'` = could not read. */
export function useDonationNotes() {
  const [list, setList] = useState<DonationNote[] | null | 'failed'>(null);
  const [round, setRound] = useState(0);
  const reload = useCallback(async () => setRound((n) => n + 1), []);
  // Coming back to a screen (the hub, after notes were added or removed elsewhere) reads the notes again.
  useFocusEffect(
    useCallback(() => {
      setRound((n) => n + 1);
    }, []),
  );
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listDonations(db, owner.id);
        if (!cancelled) setList(rows);
      } catch (e) {
        log.warn('could not read donation notes', e);
        if (!cancelled) setList('failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [round]);
  const remove = useCallback(
    async (id: string) => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        await deleteDonation(db, owner.id, id);
      } catch (e) {
        log.warn('could not remove a donation note', e);
      }
      await reload();
    },
    [reload],
  );
  return { list, reload, remove };
}

/* ------------------------------------------------------------------ note a donation (opened from an organisation's page; the caller gives it a new `key` each time it opens, so the form starts empty) */

export function DonationNoteSheet({
  visible, org, onClose, onSaved,
}: { visible: boolean; org: { id: string; name: string }; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => toDayMonthYear(today()));
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; date?: string; save?: string }>({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const rupees = parseRupees(amount);
    const day = parseDayMonthYear(date, today());
    const next = { ...(rupees === null ? { amount: t('seva.giveErrAmount') } : null), ...(day === null ? { date: t('seva.giveErrDate') } : null) };
    setErrors(next);
    if (rupees === null || day === null) return;
    setBusy(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await addDonation(db, owner.id, { id: randomUUID(), orgId: org.id, orgName: org.name, amountRupees: rupees, donatedOn: day, note: text }, new Date().toISOString());
      onSaved();
    } catch (e) {
      log.warn('could not save a donation note', e);
      setErrors({ save: t('seva.giveSaveFailed') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('seva.giveSheetTitle')}>
      <AppText variant="small" color="textSecondary">
        {org.name}
      </AppText>
      <View style={styles.form}>
        <FormInput label={t('seva.giveAmount')} value={amount} onChangeText={setAmount} numeric maxLength={7} error={errors.amount} autoFocus />
        <FormInput label={t('seva.giveDate')} value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" maxLength={10} error={errors.date} />
        <FormInput label={t('seva.giveNoteLabel')} value={text} onChangeText={setText} maxLength={300} />
        {errors.save ? (
          <AppText variant="small" color="error" accessibilityLiveRegion="polite">
            {errors.save}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textSecondary">
          {t('seva.donationsNote')}
        </AppText>
        <View style={styles.actions}>
          <GhostButton label={t('common.cancel')} onPress={onClose} />
          <PrimaryButton label={t('seva.giveSave')} onPress={() => void save()} loading={busy} />
        </View>
      </View>
    </BottomSheet>
  );
}

/* ------------------------------------------------------------------ My donations */

export function DonationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { list, reload, remove } = useDonationNotes();
  const [removing, setRemoving] = useState<DonationNote | null>(null);

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('seva.donationsTitle')} subtitle={t('seva.donationsSubtitle')} />
      {list === null ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : list === 'failed' ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={() => void reload()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={HandHeart}
          title={t('seva.donationsEmpty')}
          body={t('seva.donationsEmptyHint')}
          action={{ label: t('seva.donationsFind'), primary: true, onPress: () => router.push({ pathname: '/seva/ngos', params: { help: 'donate' } } as never) }}
        />
      ) : (
        <>
          <View style={[styles.total, { backgroundColor: colors.primarySoft }]} accessibilityRole="summary">
            <AppText variant="small" color="textSecondary">
              {t('seva.donationsTotal')}
            </AppText>
            <AppText variant="title" display color="heading">
              {formatRupees(totalRupees(list))}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {t('seva.donationsCount', { count: list.length })}
            </AppText>
          </View>
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            {list.map((d, i) => (
              <View key={d.id} style={[styles.row, i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator } : null]}>
                <PressableScale
                  onPress={() => router.push({ pathname: '/seva/ngo', params: { id: d.orgId } } as never)}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.orgName}. ${formatRupees(d.amountRupees)}. ${shownDate(d.donatedOn)}. ${t('seva.donationsOpenOrg')}`}
                  style={styles.rowMain}
                >
                  <AppText variant="body" weight="medium" color="heading" numberOfLines={2}>
                    {d.orgName}
                  </AppText>
                  <AppText variant="small" color="textSecondary">
                    {shownDate(d.donatedOn)}
                  </AppText>
                  {d.note ? (
                    <AppText variant="small" numberOfLines={3}>
                      {d.note}
                    </AppText>
                  ) : null}
                </PressableScale>
                <View style={styles.rowSide}>
                  <AppText variant="body" weight="bold" color="primary">
                    {formatRupees(d.amountRupees)}
                  </AppText>
                  <PressableScale onPress={() => setRemoving(d)} accessibilityRole="button" accessibilityLabel={`${t('seva.donationsRemove')}: ${d.orgName}`} hitSlop={8} style={styles.trash}>
                    <Trash2 size={18} color={colors.textSecondary} />
                  </PressableScale>
                </View>
              </View>
            ))}
          </View>
          <PrimaryButton label={t('seva.donationsFind')} onPress={() => router.push({ pathname: '/seva/ngos', params: { help: 'donate' } } as never)} />
          <AppText variant="caption" color="textSecondary" align="center">
            {t('seva.donationsNote')}
          </AppText>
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
          const id = removing?.id;
          setRemoving(null);
          if (id) void remove(id);
        }}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm, marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
  total: { borderRadius: radius.xl, padding: spacing.lg, gap: 2 },
  card: { borderRadius: radius.xl, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.md },
  rowMain: { flex: 1, gap: 2 },
  rowSide: { alignItems: 'flex-end', gap: spacing.xs },
  trash: { minHeight: 36, minWidth: 36, alignItems: 'center', justifyContent: 'center' },
});
