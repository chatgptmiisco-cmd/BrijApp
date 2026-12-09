import { Mic, Play, Square, Trash2, Volume2, VolumeX } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { PressableScale } from '@/components/PressableScale';
import { useToast } from '@/components/Toast';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { japNameScript, type JapName } from './jap-names';
import {
  DEFAULT_JAP_SOUND,
  readJapSound,
  resolveSource,
  writeJapSoundEnabled,
  writeJapSoundSource,
  type JapSoundSettings,
  type JapSoundSource,
} from './jap-sound';
import { deleteOwnVoice, hasOwnVoice, playJapName, saveOwnVoice, stopJapSound } from './jap-sound-player';

const log = createLogger('jap-sound-ui');
const MAX_RECORD_MS = 6000;
const MIN_RECORD_MS = 300;

export interface JapSound {
  readonly enabled: boolean;
  readonly source: JapSoundSource;
  readonly hasVoice: boolean;
  /** Called on every bead tap. Instant, silent when sound is off. */
  play(): void;
  setEnabled(on: boolean): void;
  setSource(source: JapSoundSource): void;
  /** Keeps a freshly recorded voice for this name and switches to it. */
  keepRecording(uri: string): boolean;
  removeVoice(): void;
  preview(source: JapSoundSource): void;
}

/** Sound settings for the name on screen (saved on the phone) and the function the bead calls on every tap. */
export function useJapSound(name: JapName): JapSound {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [settings, setSettings] = useState<JapSoundSettings>(DEFAULT_JAP_SOUND);
  const [voiceTick, setVoiceTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const stored = await readJapSound(db, owner.id);
        if (cancelled) return;
        setOwnerId(owner.id);
        setSettings(stored);
      } catch (error) {
        log.warn('could not read the sound settings', error);
      }
    })();
    return () => {
      cancelled = true;
      stopJapSound();
    };
  }, []);

  // voiceTick makes this re-check the file after a recording is saved or removed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hasVoice = useMemo(() => (ownerId ? hasOwnVoice(ownerId, name.key) : false), [ownerId, name.key, voiceTick]);
  const source = resolveSource(settings.source[name.key], hasVoice);

  const save = useCallback(async (task: (db: Awaited<ReturnType<typeof getDatabase>>['db'], owner: string, now: string) => Promise<void>) => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await task(db, owner.id, new Date().toISOString());
    } catch (error) {
      log.warn('could not save the sound settings', error);
    }
  }, []);

  const setEnabled = useCallback(
    (on: boolean) => {
      setSettings((s) => ({ ...s, enabled: on }));
      if (!on) stopJapSound();
      void save((db, owner, now) => writeJapSoundEnabled(db, owner, on, now));
    },
    [save],
  );

  const setSource = useCallback(
    (next: JapSoundSource) => {
      setSettings((s) => ({ ...s, source: { ...s.source, [name.key]: next } }));
      void save((db, owner, now) => writeJapSoundSource(db, owner, name.key, next, now));
    },
    [name.key, save],
  );

  return {
    enabled: settings.enabled,
    source,
    hasVoice,
    play: () => {
      if (settings.enabled && ownerId) playJapName(ownerId, name.key, source);
    },
    setEnabled,
    setSource,
    keepRecording: (uri: string) => {
      if (!ownerId || !saveOwnVoice(ownerId, name.key, uri)) return false;
      setVoiceTick((n) => n + 1);
      setSource('voice');
      return true;
    },
    removeVoice: () => {
      if (!ownerId) return;
      deleteOwnVoice(ownerId, name.key);
      setVoiceTick((n) => n + 1);
      setSource('phone');
    },
    preview: (which: JapSoundSource) => {
      if (ownerId) playJapName(ownerId, name.key, which);
    },
  };
}

/** One quiet row under the counter: the sound switch and the way to choose or record the voice. */
export function JapSoundControls({ name, sound, disabled }: { name: JapName; sound: JapSound; disabled?: boolean }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const [open, setOpen] = useState(false);
  const label = sound.source === 'voice' ? t('sankalp.voiceOwn') : t('sankalp.voicePhone');
  const Icon = sound.enabled ? Volume2 : VolumeX;

  return (
    <View style={[styles.row, { backgroundColor: colors.card }]}>
      <Icon size={20} color={sound.enabled ? colors.primary : colors.textSecondary} strokeWidth={2} />
      <View style={styles.rowText}>
        <AppText variant="body" weight="medium">
          {t('sankalp.soundTitle')}
        </AppText>
        <AppText variant="caption" color="textSecondary">
          {sound.enabled ? `${t('sankalp.soundOnHint')} · ${label}` : t('sankalp.soundOffHint')}
        </AppText>
      </View>
      {sound.enabled ? (
        <PressableScale
          onPress={() => setOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('sankalp.voiceChange')}
          style={[styles.change, { backgroundColor: colors.primarySoft }]}
        >
          <AppText variant="small" weight="medium" color="primary">
            {t('sankalp.voiceChange')}
          </AppText>
        </PressableScale>
      ) : null}
      <Switch
        value={sound.enabled}
        onValueChange={sound.setEnabled}
        disabled={disabled}
        accessibilityLabel={t('sankalp.soundTitle')}
        trackColor={{ false: colors.separator, true: colors.primary }}
      />

      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('sankalp.voiceSheetTitle', { name: japNameScript(name, language) })}>
        <VoiceSheet name={name} sound={sound} onDone={() => setOpen(false)} />
      </BottomSheet>
    </View>
  );
}

function VoiceSheet({ name, sound, onDone }: { name: JapName; sound: JapSound; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const audio = optionalModules.audio();
  const own = sound.source === 'voice';

  const choice = (source: JapSoundSource, text: string, enabled: boolean) => {
    const on = sound.source === source;
    return (
      <PressableScale
        onPress={() => {
          sound.setSource(source);
          sound.preview(source);
        }}
        disabled={!enabled}
        accessibilityRole="radio"
        accessibilityState={{ selected: on, disabled: !enabled }}
        style={[styles.choice, { backgroundColor: on ? colors.primary : colors.primarySoft, opacity: enabled ? 1 : 0.5 }]}
      >
        <AppText variant="body" weight="bold" style={{ color: on ? colors.onPrimary : colors.text }}>
          {text}
        </AppText>
      </PressableScale>
    );
  };

  return (
    <View style={styles.sheet}>
      <View style={styles.choices}>
        {choice('phone', t('sankalp.voicePhone'), true)}
        {choice('voice', sound.hasVoice ? t('sankalp.voiceOwn') : t('sankalp.voiceOwnNone'), sound.hasVoice)}
      </View>
      <SecondaryButton
        label={t('sankalp.voiceListen')}
        icon={<Play size={18} color={colors.primary} strokeWidth={2} />}
        onPress={() => sound.preview(own ? 'voice' : 'phone')}
        size="sm"
      />
      {audio ? <VoiceRecorder audio={audio} name={name} sound={sound} /> : <AppText variant="small" color="textSecondary">{t('sankalp.voiceNeedUpdate')}</AppText>}
      {sound.hasVoice ? (
        <SecondaryButton
          label={t('sankalp.voiceDelete')}
          icon={<Trash2 size={18} color={colors.primary} strokeWidth={2} />}
          onPress={sound.removeVoice}
          size="sm"
        />
      ) : null}
      <PrimaryButton label={t('common.close')} onPress={onDone} size="sm" />
    </View>
  );
}

/** Records the person saying the name once (up to a few seconds) and keeps it on this phone. */
function VoiceRecorder({ audio, name, sound }: { audio: typeof import('expo-audio'); name: JapName; sound: JapSound }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const recorder = audio.useAudioRecorder({ ...audio.RecordingPresets.HIGH_QUALITY, numberOfChannels: 1 });
  const [recording, setRecording] = useState(false);
  const [denied, setDenied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  const finish = useCallback(async () => {
    if (!busy.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    let length = 0;
    try {
      length = recorder.getStatus().durationMillis;
      await recorder.stop();
    } catch (error) {
      log.warn('stop failed', error);
    }
    const uri = recorder.uri;
    await audio.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false }).catch(() => undefined);
    busy.current = false;
    setRecording(false);
    if (!uri || length < MIN_RECORD_MS) {
      toast.show(t('sankalp.voiceTooShort'), 'error');
      return;
    }
    if (sound.keepRecording(uri)) {
      toast.show(t('sankalp.voiceSaved'));
      sound.preview('voice');
    } else toast.show(t('sankalp.voiceSaveError'), 'error');
  }, [audio, recorder, sound, t, toast]);

  // Leaving the sheet mid-recording stops the microphone.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);
  useEffect(
    () => () => {
      if (busy.current) void finishRef.current();
    },
    [],
  );

  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      let perm = await audio.getRecordingPermissionsAsync();
      if (!perm.granted) perm = await audio.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setDenied(true);
        busy.current = false;
        return;
      }
      setDenied(false);
      stopJapSound();
      await audio.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      timer.current = setTimeout(() => void finishRef.current(), MAX_RECORD_MS);
    } catch (error) {
      log.warn('could not start recording', error);
      busy.current = false;
      toast.show(t('bhajan.permDenied'), 'error');
    }
  };

  return (
    <View style={styles.recorder}>
      {recording ? (
        <>
          <AppText variant="body" align="center">
            {t('sankalp.voiceRecording', { name: name.lat })}
          </AppText>
          <PrimaryButton label={t('sankalp.voiceStop')} icon={<Square size={18} color={colors.onPrimary} strokeWidth={2} />} onPress={() => void finish()} size="sm" />
        </>
      ) : (
        <SecondaryButton
          label={sound.hasVoice ? t('sankalp.voiceRerecord') : t('sankalp.voiceRecord')}
          icon={<Mic size={18} color={colors.primary} strokeWidth={2} />}
          onPress={() => void start()}
          size="sm"
        />
      )}
      {denied ? (
        <View style={styles.recorder}>
          <AppText variant="small" color="textSecondary" align="center">
            {t('sankalp.voiceNeedMic')}
          </AppText>
          <SecondaryButton label={t('bhajan.openSettings')} onPress={() => void Linking.openSettings()} size="sm" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  rowText: { flex: 1, gap: 2 },
  change: { minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sheet: { gap: spacing.md },
  choices: { flexDirection: 'row', gap: spacing.sm },
  choice: { flex: 1, minHeight: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  recorder: { gap: spacing.sm, alignItems: 'stretch' },
});
