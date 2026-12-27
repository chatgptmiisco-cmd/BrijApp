import { randomUUID } from 'expo-crypto';
import { Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { useToast } from '@/components/Toast';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { addVisit, deleteVisit, listVisits, type Visit, type VisitIssue } from './visits-sql';

const log = createLogger('passport-visits');

/**
 * Places the person has been, recorded by themselves (PAS-05). Always labelled "self-recorded": a
 * typed visit is a memory, never proof of presence, and no place catalogue is implied.
 */
export function VisitsSection({ version = 0, formatDate }: { version?: number; /** Web only: how a recorded day is shown. Native keeps the stored form. */ formatDate?: (isoDay: string) => string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const today = () => localDateOf(Date.now(), deviceTimeZone());
  const [visits, setVisits] = useState<Visit[]>([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [issues, setIssues] = useState<VisitIssue[]>([]);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setVisits(await listVisits(db, owner.id));
    } catch (error) {
      log.warn('could not read visits', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listVisits(db, owner.id);
        if (!cancelled) setVisits(rows);
      } catch (error) {
        log.warn('could not read visits', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [version]);

  const save = async () => {
    setBusy(true);
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const result = await addVisit(
        db,
        owner.id,
        { id: randomUUID(), placeName: name, visitedOn: date, note },
        new Date().toISOString(),
        today(),
      );
      if (!result.ok) {
        setIssues(result.issues);
        return;
      }
      setIssues([]);
      setName('');
      setNote('');
      setDate(today());
      toast.show(t('ui.visitSaved'), 'success');
      await reload();
    } catch (error) {
      log.warn('could not save the visit', error);
      toast.show(t('ui.visitSaveFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      if (await deleteVisit(db, owner.id, id)) await reload();
    } catch (error) {
      log.warn('could not delete the visit', error);
    }
  };

  const nameError = issues.includes('NAME_REQUIRED')
    ? t('ui.visitErrName')
    : issues.includes('NAME_TOO_LONG')
      ? t('ui.visitErrNameLong')
      : undefined;
  const dateError = issues.includes('FUTURE_DATE')
    ? t('ui.visitErrFuture')
    : issues.includes('BAD_DATE')
      ? t('ui.visitErrDate')
      : undefined;

  return (
    <View style={styles.wrap}>
      <AppText variant="bodyLarge" weight="bold" accessibilityRole="header">
        {t('ui.visitsTitle')}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {t('ui.visitsHint')}
      </AppText>
      <FormInput label={t('ui.visitPlace')} value={name} onChangeText={setName} maxLength={120} error={nameError} />
      <FormInput label={t('ui.visitDate')} value={date} onChangeText={setDate} maxLength={10} placeholder="YYYY-MM-DD" error={dateError} keyboardType="numbers-and-punctuation" />
      <FormInput
        label={t('ui.visitNote')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        error={issues.includes('NOTE_TOO_LONG') ? t('ui.visitErrNote') : undefined}
      />
      <PrimaryButton label={t('ui.visitAdd')} loading={busy} onPress={() => void save()} />

      {visits.length === 0 ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.visitsEmpty')}
        </AppText>
      ) : (
        visits.map((v) => (
          <View key={v.id} style={[styles.row, { backgroundColor: colors.card }]}>
            <View style={styles.grow}>
              <AppText weight="semibold">{v.placeName}</AppText>
              <AppText variant="small" color="textSecondary">
                {`${formatDate ? formatDate(v.visitedOn) : v.visitedOn} · ${t('ui.visitSelfRecorded')}`}
              </AppText>
              {v.note ? (
                <AppText variant="small" color="textSecondary">
                  {v.note}
                </AppText>
              ) : null}
            </View>
            <PressableScale
              onPress={() => void remove(v.id)}
              accessibilityRole="button"
              accessibilityLabel={t('ui.visitDelete')}
              style={styles.delete}
            >
              <Trash2 size={18} color={colors.error} />
            </PressableScale>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  grow: { flex: 1, gap: 2 },
  delete: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
