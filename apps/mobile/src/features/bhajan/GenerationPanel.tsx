import { useFocusEffect } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ProgressBar } from '@/components/Progress';
import { useToast } from '@/components/Toast';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { useConsentStore } from '@/stores/consent-store';
import { toGenMode, viewOf, errorKind, isRetryable, type Availability, type ErrorKind, type GenMode, type LocalJob } from './bhajan-jobs';
import { recordingUri } from './bhajan-files';
import { bhajanJobRepository } from './bhajan-job-repository';
import { bhajanEngine } from './bhajan-runtime';
import type { Bhajan } from './bhajan-repository';
import { BhajanPlayer } from './bhajan-ui';
import { useStudioAvailability } from './studio-capabilities';

const log = createLogger('bhajan-panel');

const AVAIL_KEY: Record<Exclude<Availability, 'available'>, string> = {
  needs_sign_in: 'bhajan.gen.availSignIn',
  not_enabled: 'bhajan.gen.availNotEnabled',
  unknown: 'bhajan.gen.availUnknown',
  off: 'bhajan.gen.availOff',
};
const ERROR_KEY: Record<ErrorKind, string> = {
  network: 'bhajan.gen.errNetwork', limit: 'bhajan.gen.errLimit', consent: 'bhajan.gen.errConsent',
  not_enabled: 'bhajan.gen.errNotEnabled', mode_off: 'bhajan.gen.errModeOff', sign_in: 'bhajan.gen.errSignIn',
  bad_audio: 'bhajan.gen.errBadAudio', unsupported_format: 'bhajan.gen.errUnsupported', upload_failed: 'bhajan.gen.errUpload',
  too_long: 'bhajan.gen.errBadAudio', cancelled: 'bhajan.gen.cancelled', other: 'bhajan.gen.errOther',
};

/** The person's requests for this bhajan, newest first. Follows the engine, and picks work back up when the app returns. */
function useJobs(ownerId: string, bhajanId: string): LocalJob[] {
  const [jobs, setJobs] = useState<LocalJob[]>([]);
  const reload = useCallback(async () => setJobs(await bhajanJobRepository.listForBhajan(ownerId, bhajanId)), [ownerId, bhajanId]);
  useFocusEffect(
    useCallback(() => {
      void reload();
      void bhajanEngine.resume(ownerId);
    }, [reload, ownerId]),
  );
  useEffect(() => {
    const off = bhajanEngine.onChange(() => void reload());
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void bhajanEngine.resume(ownerId);
        void reload();
      }
    });
    return () => {
      off();
      sub.remove();
    };
  }, [ownerId, reload]);
  return jobs;
}

export function GenerationPanel({ ownerId, bhajan }: { ownerId: string; bhajan: Bhajan }) {
  const { t } = useTranslation();
  const toast = useToast();
  const avail = useStudioAvailability();
  const jobs = useJobs(ownerId, bhajan.id);
  const consentGranted = useConsentStore((s) => s.state.bhajan_ai);
  const [consentOpen, setConsentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<GenMode[]>([]);

  const modes = bhajan.settings.modes.map(toGenMode);
  const availableModes = modes.filter((m) => avail[m] === 'available');
  const latest = (m: GenMode) => jobs.find((j) => j.mode === m);
  const isOpen = (m: GenMode) => {
    const j = latest(m);
    return !!j && j.phase !== 'DONE' && !j.errorCode;
  };
  const toStart = availableModes.filter((m) => !isOpen(m));

  const grant = async (): Promise<boolean> => {
    try {
      const ev = await useConsentStore.getState().setPurpose('bhajan_ai', true, 'bhajan_studio');
      await bhajanEngine.grantConsent({ id: ev.id, purpose: 'bhajan_ai', action: 'grant', noticeVersion: ev.noticeVersion, source: ev.source, occurredAt: ev.occurredAt });
      return true;
    } catch (error) {
      log.warn('could not record consent', error);
      toast.show(t('bhajan.gen.errNetwork'), 'error');
      return false;
    }
  };

  const startModes = async (list: GenMode[]) => {
    for (const m of list) await bhajanEngine.start(ownerId, bhajan.id, m);
  };

  const make = async () => {
    if (!toStart.length) return;
    if (toStart.includes('ai_voice') && !bhajan.lyrics?.trim()) {
      toast.show(t('bhajan.gen.needLyrics'), 'error');
      return;
    }
    if (!consentGranted) {
      setPending(toStart);
      setConsentOpen(true);
      return;
    }
    await startModes(toStart);
  };

  const agree = async () => {
    setBusy(true);
    const ok = await grant();
    setBusy(false);
    if (!ok) return;
    setConsentOpen(false);
    await startModes(pending);
  };

  const withdraw = async () => {
    try {
      const ev = await useConsentStore.getState().setPurpose('bhajan_ai', false, 'bhajan_studio');
      await bhajanEngine.grantConsent({ id: ev.id, purpose: 'bhajan_ai', action: 'withdraw', noticeVersion: ev.noticeVersion, source: ev.source, occurredAt: ev.occurredAt });
      toast.show(t('bhajan.gen.consentWithdrawn'));
    } catch (error) {
      log.warn('could not withdraw consent on the server', error);
      toast.show(t('bhajan.gen.errNetwork'), 'error');
    }
  };

  const share = async (uri: string) => {
    const sharing = optionalModules.sharing();
    try {
      if (sharing && (await sharing.isAvailableAsync())) await sharing.shareAsync(uri, { mimeType: 'audio/mpeg', dialogTitle: bhajan.title });
      else toast.show(t('bhajan.needsUpdate'), 'error');
    } catch (error) {
      log.warn('share failed', error);
    }
  };

  const safely = async (task: () => Promise<unknown>) => {
    try {
      await task();
    } catch (error) {
      log.warn('action failed', error);
      toast.show(t('bhajan.gen.errNetwork'), 'error');
    }
  };

  const modeCard = (m: GenMode) => {
    const title = t(m === 'own_voice' ? 'bhajan.modeOwn' : 'bhajan.modeAi');
    const a = avail[m];
    const j = latest(m);
    const view = j ? viewOf(j) : null;
    const pct = j ? Math.round((bhajanEngine.progressOf(j.id) ?? 0) * 100) : 0;
    const kind = errorKind(j?.errorCode);
    const file = j?.outputFile ? recordingUri(ownerId, j.outputFile) : null;
    const showStatus = a === 'available' || (j && view !== null);
    return (
      <SpiritualCard key={m} tone={view === 'done' ? 'tinted' : 'plain'}>
        <AppText variant="bodyLarge" display color="heading">{title}</AppText>
        {a !== 'available' && !j ? <AppText variant="small" color="textSecondary">{t(AVAIL_KEY[a])}</AppText> : null}
        {showStatus && view === 'uploading' ? (
          <>
            <AppText>{t('bhajan.gen.uploading', { pct })}</AppText>
            <ProgressBar value={pct / 100} label={t('bhajan.gen.uploading', { pct })} />
          </>
        ) : null}
        {view === 'submitting' ? <AppText>{t('bhajan.gen.submitting')}</AppText> : null}
        {view === 'waiting' ? <AppText>{t('bhajan.gen.waiting')}</AppText> : null}
        {view === 'working' ? <AppText>{t('bhajan.gen.working')}</AppText> : null}
        {view === 'cancelling' ? <AppText>{t('bhajan.gen.cancelling')}</AppText> : null}
        {view === 'uploading' || view === 'submitting' || view === 'waiting' || view === 'working' ? (
          <>
            <AppText variant="caption" color="textSecondary">{t('bhajan.gen.leaveHint')}</AppText>
            {j ? <GhostButton label={t('bhajan.gen.stop')} onPress={() => void safely(() => bhajanEngine.cancel(ownerId, j.id))} /> : null}
          </>
        ) : null}
        {view === 'done' && j ? (
          <>
            <AppText weight="semibold">{t('bhajan.gen.done')}</AppText>
            {file ? <BhajanPlayer uri={file} label={t(j.isAi ? 'bhajan.gen.resultAi' : 'bhajan.gen.resultOwn')} /> : <AppText variant="small" color="textSecondary">{t('bhajan.gen.waiting')}</AppText>}
            {j.isAi ? <AppText variant="caption" color="textSecondary">{t('bhajan.gen.aiNote')}</AppText> : null}
            {file ? <SecondaryButton label={t('bhajan.gen.shareSave')} icon={<Share2 size={18} />} size="sm" onPress={() => void share(file)} /> : null}
            <GhostButton label={t('bhajan.gen.makeAgain')} onPress={() => void safely(() => bhajanEngine.retry(ownerId, j.id))} />
          </>
        ) : null}
        {view === 'failed' && j ? (
          <>
            <AppText color="error">{t(ERROR_KEY[kind])}</AppText>
            {j.errorCode === 'lyrics_required' ? <AppText variant="small" color="textSecondary">{t('bhajan.gen.needLyrics')}</AppText> : null}
            {isRetryable(j.errorCode) || j.phase === 'DONE' ? (
              <SecondaryButton label={t('bhajan.gen.tryAgain')} size="sm" onPress={() => void safely(() => bhajanEngine.retry(ownerId, j.id))} />
            ) : null}
            {kind === 'consent' && j.phase !== 'DONE' ? (
              <SecondaryButton
                label={t('bhajan.gen.consentAgree')}
                size="sm"
                onPress={() => void safely(async () => {
                  if (await grant()) {
                    await bhajanEngine.dismiss(ownerId, j.id);
                    await bhajanEngine.start(ownerId, bhajan.id, m);
                  }
                })}
              />
            ) : null}
            {j.phase !== 'DONE' && j.serverJobId === null ? <GhostButton label={t('bhajan.gen.dismiss')} onPress={() => void safely(() => bhajanEngine.dismiss(ownerId, j.id))} /> : null}
          </>
        ) : null}
        {view === 'cancelled' && j ? (
          <>
            <AppText color="textSecondary">{t('bhajan.gen.cancelled')}</AppText>
            <GhostButton label={t('bhajan.gen.makeAgain')} onPress={() => void safely(() => bhajanEngine.retry(ownerId, j.id))} />
          </>
        ) : null}
      </SpiritualCard>
    );
  };

  // Nothing switched on for anyone yet: say so plainly, and nothing is ever sent.
  if (modes.every((m) => avail[m] !== 'available') && !jobs.length) {
    return (
      <View style={styles.stack}>
        <SpiritualCard tone="accent">
          <AppText variant="bodyLarge" display color="heading">{t('bhajan.notConnectedTitle')}</AppText>
          <AppText color="textSecondary">{t('bhajan.notConnectedBody')}</AppText>
          {modes.map((m) => (avail[m] === 'off' ? null : <AppText key={m} variant="small" color="textSecondary">{`${t(m === 'own_voice' ? 'bhajan.modeOwn' : 'bhajan.modeAi')}: ${t(AVAIL_KEY[avail[m] as Exclude<Availability, 'available'>])}`}</AppText>))}
          <PrimaryButton label={t('bhajan.makeSong')} disabled onPress={() => undefined} />
        </SpiritualCard>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      <AppText variant="bodyLarge" display color="heading">{t('bhajan.gen.title')}</AppText>
      <AppText variant="small" color="textSecondary">{t('bhajan.gen.hint')}</AppText>
      {modes.map(modeCard)}
      <PrimaryButton label={t('bhajan.makeSong')} disabled={!toStart.length} onPress={() => void make()} />
      {consentGranted ? <GhostButton label={t('bhajan.gen.consentWithdraw')} onPress={() => void withdraw()} /> : null}

      <BottomSheet visible={consentOpen} onClose={() => setConsentOpen(false)} title={t('bhajan.gen.consentTitle')}>
        <AppText color="textSecondary">{t('bhajan.gen.consentBody')}</AppText>
        <PrimaryButton label={t('bhajan.gen.consentAgree')} loading={busy} onPress={() => void agree()} />
        <GhostButton label={t('common.cancel')} onPress={() => setConsentOpen(false)} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({ stack: { gap: spacing.md } });
