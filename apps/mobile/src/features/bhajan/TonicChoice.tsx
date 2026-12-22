import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import type { BhajanSettings } from './bhajan-catalogue';
import { recordingUri } from './bhajan-files';
import { BhajanPlayer } from './bhajan-ui';
import { tonicOfferFrom } from './tonic-choice';

const log = createLogger('tonic-choice');

interface Props {
  ownerId: string;
  fileName: string;
  settings: BhajanSettings;
  reportJson: string | null;
  /** Saves the new settings with the recording and makes the song again. */
  onChange: (next: BhajanSettings) => Promise<void>;
}

/**
 * Optional, and only when the engine could not be sure of the musical foundation: listen to two or three versions of YOUR voice
 * with a soft drone and pick the nicest. No musical words, no network. Automatic stays the default; "keep it simple" is always there.
 */
export function TonicChoice({ ownerId, fileName, settings, reportJson, onChange }: Props) {
  const { t } = useTranslation();
  const offer = useMemo(() => tonicOfferFrom(reportJson), [reportJson]);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const engine = optionalModules.bhajanEngine();
  let supported = false;
  try {
    supported = !!engine?.BhajanEngine.capabilities().tonicPreview;
  } catch {
    supported = false;
  }

  const commit = async (next: BhajanSettings) => {
    setBusy(true);
    try {
      await onChange(next);
    } catch (error) {
      log.warn('could not save the choice', error);
    } finally {
      setBusy(false);
    }
  };

  // A choice was made: say so, and let the person go back to automatic.
  if (settings.tonicPc !== undefined) {
    return (
      <View style={styles.box}>
        <AppText variant="caption" color="textSecondary">{t('bhajan.local.tonic.chosen')}</AppText>
        <GhostButton label={t('bhajan.local.tonic.auto')} disabled={busy} onPress={() => void commit({ ...settings, tonicPc: undefined, tonicDismissed: undefined })} />
      </View>
    );
  }
  if (!offer || !supported || settings.tonicDismissed) return null;

  const listen = async () => {
    const FS = optionalModules.fileSystem();
    const source = recordingUri(ownerId, fileName);
    if (!engine || !FS || !source) { setState('error'); return; }
    setState('loading');
    try {
      const r = await engine.BhajanEngine.previewTonic({
        inputPath: source,
        candidatesHz: offer.candidates.map((c) => c.hz),
        startS: offer.startS,
        durS: offer.durS,
        outputDir: new FS.Directory(FS.Paths.cache, 'bhajan-previews').uri,
      });
      setFiles(r.files.map((f) => (f.startsWith('file://') ? f : `file://${f}`)));
      setState('ready');
    } catch (error) {
      log.warn('tonic previews failed', error);
      setState('error');
    }
  };

  return (
    <View style={styles.box}>
      <AppText weight="semibold">{t('bhajan.local.tonic.title')}</AppText>
      <AppText variant="small" color="textSecondary">{t('bhajan.local.tonic.body')}</AppText>
      {state === 'idle' || state === 'error' ? (
        <>
          {state === 'error' ? <AppText variant="small" color="error">{t('bhajan.local.tonic.failed')}</AppText> : null}
          <SecondaryButton label={t('bhajan.local.tonic.listen')} size="sm" onPress={() => void listen()} />
        </>
      ) : null}
      {state === 'loading' ? <AppText variant="small" color="textSecondary">{t('bhajan.local.tonic.preparing')}</AppText> : null}
      {state === 'ready'
        ? files.map((uri, i) => (
            <View key={uri} style={styles.option}>
              <BhajanPlayer uri={uri} label={t('bhajan.local.tonic.option', { n: i + 1 })} />
              <PrimaryButton
                label={t('bhajan.local.tonic.use')}
                size="sm"
                disabled={busy}
                onPress={() => void commit({ ...settings, tonicPc: offer.candidates[i]?.pc })}
              />
            </View>
          ))
        : null}
      <GhostButton label={t('bhajan.local.tonic.keep')} disabled={busy} onPress={() => void commit({ ...settings, tonicDismissed: true })} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: spacing.sm }, option: { gap: spacing.xs } });
