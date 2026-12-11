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
import { bhajanEngine, localEngine } from './bhajan-runtime';
import { STAGES, STAGE_COUNT } from './local-generation';
import type { Bhajan } from './bhajan-repository';
import { BhajanPlayer } from './bhajan-ui';
import type { BhajanSettings } from './bhajan-catalogue';
import { TonicChoice } from './TonicChoice';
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
  too_long: 'bhajan.gen.errTooLong', cancelled: 'bhajan.gen.cancelled', other: 'bhajan.gen.errOther',
  low_storage: 'bhajan.local.errStorage', low_memory: 'bhajan.local.errMemory', needs_update: 'bhajan.needsUpdate',
  interrupted: 'bhajan.local.errInterrupted', save_failed: 'bhajan.local.errSave',
};

/** On-device jobs (Mode A) belong to the local engine; everything else to the studio server. */
const engineOf = (j: LocalJob) => (j.engine === 'device' ? localEngine : bhajanEngine);

/** The person's requests for this bhajan, newest first. Follows the engine, and picks work back up when the app returns. */
function useJobs(ownerId: string, bhajanId: string): LocalJob[] {
  const [jobs, setJobs] = useState<LocalJob[]>([]);
  const reload = useCallback(async () => setJobs(await bhajanJobRepository.listForBhajan(ownerId, bhajanId)), [ownerId, bhajanId]);
  useFocusEffect(
    useCallback(() => {
      void reload();
      void bhajanEngine.resume(ownerId);
      void localEngine.resume(ownerId);
      void localEngine.reconcile(ownerId, bhajanId).then(reload);
    }, [reload, ownerId, bhajanId]),
  );
  useEffect(() => {
    const offCloud = bhajanEngine.onChange(() => void reload());
    const offLocal = localEngine.onChange(() => void reload());
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void bhajanEngine.resume(ownerId);
        void localEngine.resume(ownerId);
        void reload();
      }
    });
    return () => {
      offCloud();
      offLocal();
      sub.remove();
    };
  }, [ownerId, reload]);
  return jobs;
}

export function GenerationPanel({ ownerId, bhajan, onSettingsChange }: { ownerId: string; bhajan: Bhajan; onSettingsChange?: (next: BhajanSettings) => Promise<void> }) {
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
    for (const m of list) await (m === 'own_voice' ? localEngine.start(ownerId, bhajan.id) : bhajanEngine.start(ownerId, bhajan.id, m));
  };

  const make = async () => {
    if (!toStart.length) return;
    if (toStart.includes('ai_voice') && !bhajan.lyrics?.trim()) {
      toast.show(t('bhajan.gen.needLyrics'), 'error');
      return;
    }
    // Only the studio-server mode needs the cloud consent; "My own voice" never leaves the phone.
    const cloud = toStart.filter((m) => m !== 'own_voice');
    if (toStart.includes('own_voice')) await startModes(['own_voice']);
    if (!cloud.length) return;
    if (!consentGranted) {
      setPending(cloud);
      setConsentOpen(true);
      return;
    }
    await startModes(cloud);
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
      if (sharing && (await sharing.isAvailableAsync())) await sharing.shareAsync(uri, { mimeType: uri.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg', dialogTitle: bhajan.title });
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
    const local = j?.engine === 'device';
    const pct = j ? Math.round((engineOf(j).progressOf(j.id) ?? 0) * 100) : 0;
    const step = Math.min(Math.max(j?.stage ?? 0, 0), STAGE_COUNT - 1);
    const kind = errorKind(j?.errorCode);
    const file = j?.outputFile ? recordingUri(ownerId, j.outputFile) : null;
    const showStatus = a === 'available' || (j && view !== null);
    return (
      <SpiritualCard key={m} tone={view === 'done' ? 'tinted' : 'plain'}>
        <AppText variant="bodyLarge" display color="heading">{title}</AppText>
        {a !== 'available' && !j ? <AppText variant="small" color="textSecondary">{t(m === 'own_voice' ? 'bhajan.needsUpdate' : AVAIL_KEY[a])}</AppText> : null}
        {m === 'own_voice' && a === 'available' && !j ? <AppText variant="small" color="textSecondary">{t('bhajan.local.privacy')}</AppText> : null}
        {showStatus && view === 'uploading' ? (
          <>
            <AppText>{t('bhajan.gen.uploading', { pct })}</AppText>
            <ProgressBar value={pct / 100} label={t('bhajan.gen.uploading', { pct })} />
          </>
        ) : null}
        {view === 'submitting' ? <AppText>{t('bhajan.gen.submitting')}</AppText> : null}
        {view === 'waiting' ? <AppText>{t('bhajan.gen.waiting')}</AppText> : null}
        {view === 'working' && !local ? <AppText>{t('bhajan.gen.working')}</AppText> : null}
        {view === 'working' && local ? (
          <>
            <AppText>{t(`bhajan.local.stage.${STAGES[step]}`)}</AppText>
            <ProgressBar value={Math.min(1, pct / 100)} label={t('bhajan.local.step', { n: step + 1, total: STAGE_COUNT })} />
            <AppText variant="caption" color="textSecondary">{t('bhajan.local.step', { n: step + 1, total: STAGE_COUNT })}</AppText>
          </>
        ) : null}
        {view === 'cancelling' ? <AppText>{t('bhajan.gen.cancelling')}</AppText> : null}
        {view === 'uploading' || view === 'submitting' || view === 'waiting' || view === 'working' ? (
          <>
            {m === 'ai_voice' && (view === 'waiting' || view === 'working') ? <AppText variant="caption" color="textSecondary">{t('bhajan.gen.slowHint')}</AppText> : null}
            <AppText variant="caption" color="textSecondary">{t(local ? 'bhajan.local.leaveHint' : 'bhajan.gen.leaveHint')}</AppText>
            {j ? <GhostButton label={t('bhajan.gen.stop')} onPress={() => void safely(() => engineOf(j).cancel(ownerId, j.id))} /> : null}
          </>
        ) : null}
        {view === 'done' && j ? (
          <>
            <AppText weight="semibold">{t('bhajan.gen.done')}</AppText>
            {local ? <AppText variant="caption" color="textSecondary">{t('bhajan.local.ownNote')}</AppText> : null}
            {file ? <BhajanPlayer uri={file} label={t(j.isAi ? 'bhajan.gen.resultAi' : 'bhajan.gen.resultOwn')} /> : <AppText variant="small" color="textSecondary">{t('bhajan.gen.waiting')}</AppText>}
            {j.isAi ? <AppText variant="caption" color="textSecondary">{t('bhajan.gen.aiNote')}</AppText> : null}
            {file ? <SecondaryButton label={t('bhajan.gen.shareSave')} icon={<Share2 size={18} />} size="sm" onPress={() => void share(file)} /> : null}
            {local && onSettingsChange ? (
              <TonicChoice
                ownerId={ownerId}
                fileName={bhajan.fileName}
                settings={bhajan.settings}
                reportJson={j.reportJson}
                onChange={async (next) => {
                  await onSettingsChange(next);   // saved with the recording first, then the song is made again with it
                  await localEngine.retry(ownerId, j.id);
                }}
              />
            ) : null}
            <GhostButton label={t('bhajan.gen.makeAgain')} onPress={() => void safely(() => engineOf(j).retry(ownerId, j.id))} />
          </>
        ) : null}
        {view === 'failed' && j ? (
          <>
            <AppText color="error">{t(ERROR_KEY[kind])}</AppText>
            {j.errorCode === 'lyrics_required' ? <AppText variant="small" color="textSecondary">{t('bhajan.gen.needLyrics')}</AppText> : null}
            {isRetryable(j.errorCode) || j.phase === 'DONE' ? (
              <SecondaryButton label={t('bhajan.gen.tryAgain')} size="sm" onPress={() => void safely(() => engineOf(j).retry(ownerId, j.id))} />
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
            <GhostButton label={t('bhajan.gen.makeAgain')} onPress={() => void safely(() => engineOf(j).retry(ownerId, j.id))} />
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
      {/* The "sent to the studio" sentence is only true for the cloud mode; on-device My own voice sends nothing. */}
      {!modes.includes('own_voice') ?<AppText variant="small" color="textSecondary">{t('bhajan.gen.hint')}</AppText> : null}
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
