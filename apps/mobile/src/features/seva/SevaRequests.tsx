import { useFocusEffect, useRouter } from 'expo-router';
import { Building2, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton } from '@/components/Buttons';
import { ListRow } from '@/components/ListGroup';
import { SkeletonLoader } from '@/components/Progress';
import { StatusPill, type PillTone } from '@/components/StatusPill';
import { EmptyState, ErrorState } from '@/components/States';
import { useTheme } from '@/theme/ThemeProvider';
import { fetchOrg, myApplications, myOrgIds, type MyApplication } from './seva-api';
import { SevaHeader } from './seva-ui';

const TONE: Record<MyApplication['status'], PillTone> = { submitted: 'warning', approved: 'success', rejected: 'error' };
const path = (p: string, params?: Record<string, string>) => ({ pathname: p, params } as never);

/**
 * The person's own organisation requests (registrations and claims) with their review status.
 * `list` is null while reading, 'signed-out' when there is no account, 'failed' when it could not be read.
 */
export function useMyRequests() {
  const [state, setState] = useState<MyApplication[] | null | 'signed-out' | 'failed'>(null);
  const [round, setRound] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setRound((n) => n + 1);
    }, []),
  );
  useEffect(() => {
    let live = true;
    void myApplications().then((r) => {
      if (!live) return;
      setState(r.ok ? r.data : r.reason === 'signed-out' ? 'signed-out' : r.reason === 'unavailable' ? [] : 'failed');
    });
    return () => {
      live = false;
    };
  }, [round]);
  return { state, retry: () => setRound((n) => n + 1) };
}

/** The organisations this person manages (after an approval), with their names. */
function useMyOrgs() {
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      const ids = await myOrgIds();
      if (!ids.ok) return;
      const list: { id: string; name: string }[] = [];
      for (const id of ids.data.slice(0, 10)) {
        const o = await fetchOrg(id);
        if (o.ok && o.data) list.push({ id, name: o.data.name });
      }
      if (live) setOrgs(list);
    })();
    return () => {
      live = false;
    };
  }, []);
  return orgs;
}

export function RequestsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, retry } = useMyRequests();
  const orgs = useMyOrgs();
  const date = (iso: string) => new Date(iso).toLocaleDateString();

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('seva.requestsTitle')} subtitle={t('seva.requestsSubtitle')} />
      {state === null ? (
        <SkeletonLoader height={120} borderRadius={radius.xl} />
      ) : state === 'signed-out' ? (
        <EmptyState icon={ShieldCheck} title={t('seva.signInNeeded')} body={t('seva.requestsSignIn')} />
      ) : state === 'failed' ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} onRetry={retry} />
      ) : (
        <>
          {state.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={t('seva.requestsEmpty')}
              body={t('seva.requestsEmptyHint')}
              action={{ label: t('seva.registerTitle'), primary: true, onPress: () => router.push(path('/seva/register')) }}
            />
          ) : (
            state.map((a) => (
              <View key={a.id} style={[styles.card, { backgroundColor: colors.card }]}>
                <View style={styles.head}>
                  <AppText variant="body" weight="semibold" color="heading" numberOfLines={2} style={styles.flex}>
                    {a.name || t(a.kind === 'claim' ? 'seva.claim' : 'seva.registerTitle')}
                  </AppText>
                  <StatusPill label={t(`seva.appStatus.${a.status}`)} tone={TONE[a.status]} />
                </View>
                <AppText variant="small" color="textSecondary">
                  {[t(a.kind === 'claim' ? 'seva.claim' : 'seva.requestNew'), a.city || null, t('seva.requestSent', { date: date(a.createdAt) })].filter(Boolean).join(' · ')}
                </AppText>
                {a.status === 'submitted' ? (
                  <AppText variant="small">{t('seva.requestWaiting')}</AppText>
                ) : null}
                {a.status === 'approved' ? (
                  <AppText variant="small">{t('seva.requestApproved')}</AppText>
                ) : null}
                {a.status === 'rejected' ? (
                  <AppText variant="small">{a.reviewerNote ? t('seva.requestNote', { note: a.reviewerNote }) : t('seva.requestRejected')}</AppText>
                ) : null}
              </View>
            ))
          )}
          {orgs.length > 0 ? (
            <>
              <AppText variant="body" display weight="bold" color="heading" accessibilityRole="header">
                {t('seva.myOrgs')}
              </AppText>
              {orgs.map((o) => (
                <ListRow key={o.id} icon={ShieldCheck} title={o.name} subtitle={t('seva.manage')} onPress={() => router.push(path('/seva/manage', { id: o.id }))} />
              ))}
            </>
          ) : null}
          {state.length > 0 ? <PrimaryButton label={t('seva.registerTitle')} onPress={() => router.push(path('/seva/register'))} /> : null}
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
});
