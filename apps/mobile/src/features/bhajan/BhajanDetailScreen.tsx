import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, Pencil, Share2, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { BottomSheet } from '@/components/BottomSheet';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SectionHeader } from '@/components/SectionHeader';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { RoundBack } from '@/features/presence/town-ui';
import { useIdentityStore } from '@/stores/identity-store';
import { useTheme } from '@/theme/ThemeProvider';
import {
  AI_VOICES, effectiveInstruments, INSTRUMENT_IDS, OWN_VOICE_STYLES, RENDERED_INSTRUMENTS, STYLES, type BhajanSettings, type Enhancement,
  type InstrumentId, type Mode, type StyleId,
} from './bhajan-catalogue';
import { recordingUri } from './bhajan-files';
import { bhajanRepository, type Bhajan } from './bhajan-repository';
import { BhajanPlayer } from './bhajan-ui';
import { GenerationPanel } from './GenerationPanel';

const log = createLogger('bhajan-detail');

function Pick({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        styles.pick,
        { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.separator },
      ]}
    >
      <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </PressableScale>
  );
}

function ModeCard({ title, body, selected, onPress }: { title: string; body: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      feedback
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${title}. ${body}`}
      style={[styles.mode, { backgroundColor: selected ? colors.primarySoft : colors.card, borderColor: selected ? colors.primary : colors.separator }]}
    >
      <AppText variant="bodyLarge" display color="heading">{title}</AppText>
      <AppText variant="small" color="textSecondary">{body}</AppText>
    </PressableScale>
  );
}

export function BhajanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [bhajan, setBhajan] = useState<Bhajan | null | undefined>(undefined);
  const [lyrics, setLyrics] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!ownerId || !id) return;
    let live = true;
    void bhajanRepository.get(ownerId, id).then((b) => {
      if (!live) return;
      setBhajan(b);
      setLyrics(b?.lyrics ?? '');
    });
    return () => {
      live = false;
    };
  }, [ownerId, id]);

  const patch = useCallback(
    async (p: Parameters<typeof bhajanRepository.update>[2]) => {
      if (!ownerId || !id) return;
      await bhajanRepository.update(ownerId, id, p);
      setBhajan(await bhajanRepository.get(ownerId, id));
    },
    [ownerId, id],
  );

  // A recording saved with a length of 0 (the studio refuses anything under a second) is corrected from the real
  // length of the file as soon as the player has loaded it.
  const storedMs = bhajan?.durationMs;
  const healDuration = useCallback(
    (measuredMs: number) => {
      if (storedMs !== undefined && storedMs < 1000 && measuredMs >= 1000) void patch({ durationMs: measuredMs });
    },
    [storedMs, patch],
  );

  if (bhajan === undefined) return <AppScreen><View /></AppScreen>;
  if (bhajan === null || !ownerId) {
    return (
      <AppScreen>
        <RoundBack />
        <AppText>{t('bhajan.noMatch')}</AppText>
      </AppScreen>
    );
  }

  const uri = recordingUri(ownerId, bhajan.fileName);
  const s = bhajan.settings;
  const set = (change: Partial<BhajanSettings>) => void patch({ settings: { ...s, ...change } });
  const toggleMode = (m: Mode) => {
    const has = s.modes.includes(m);
    const next = has ? s.modes.filter((x) => x !== m) : [...s.modes, m];
    if (next.length) set({ modes: next });
  };
  const both = s.modes.includes('own') && s.modes.includes('ai');

  const share = async () => {
    const sharing = optionalModules.sharing();
    try {
      if (uri && sharing && (await sharing.isAvailableAsync())) await sharing.shareAsync(uri, { dialogTitle: bhajan.title });
      else toast.show(t('bhajan.needsUpdate'), 'error');
    } catch (error) {
      log.warn('share failed', error);
    }
  };

  const remove = async () => {
    setConfirmDelete(false);
    await bhajanRepository.remove(ownerId, bhajan.id);
    toast.show(t('bhajan.deleted'));
    router.back();
  };

  // "My own voice" plays only the instruments the on-device engine can really render; none others are offered for it.
  const ownOnly = !s.modes.includes('ai');
  const playable = (list: readonly InstrumentId[]) => (ownOnly ? list.filter((i) => RENDERED_INSTRUMENTS.includes(i)) : list);
  const auto = playable(effectiveInstruments(s));
  const section = (title: string, node: ReactNode) => (
    <View style={styles.section}>
      <AppText variant="small" weight="semibold" color="textSecondary">{title}</AppText>
      {node}
    </View>
  );

  return (
    <AppScreen gap={spacing.lg}>
      <View style={styles.head}>
        <RoundBack />
        <AppText variant="title" display accessibilityRole="header" style={styles.grow} numberOfLines={2}>
          {bhajan.title}
        </AppText>
        <PressableScale
          onPress={() => void patch({ favourite: !bhajan.favourite })}
          accessibilityRole="button"
          accessibilityLabel={bhajan.favourite ? t('bhajan.unfav') : t('bhajan.fav')}
          style={styles.icon}
        >
          <Heart size={24} color={colors.primary} fill={bhajan.favourite ? colors.primary : 'transparent'} />
        </PressableScale>
      </View>

      {uri ? <BhajanPlayer uri={uri} label={t('bhajan.original')} onDuration={healDuration} /> : null}

      <View style={styles.pair}>
        <View style={styles.grow}>
          <SecondaryButton label={t('bhajan.rename')} icon={<Pencil size={18} color={colors.primary} />} size="sm" onPress={() => { setName(bhajan.title); setRenaming(true); }} />
        </View>
        <View style={styles.grow}>
          <SecondaryButton label={t('bhajan.share')} icon={<Share2 size={18} color={colors.primary} />} size="sm" onPress={() => void share()} />
        </View>
      </View>

      <SectionHeader title={t('bhajan.modeTitle')} />
      <View style={styles.list}>
        <ModeCard title={t('bhajan.modeOwn')} body={t('bhajan.modeOwnBody')} selected={s.modes.includes('own')} onPress={() => toggleMode('own')} />
        <ModeCard title={t('bhajan.modeAi')} body={t('bhajan.modeAiBody')} selected={s.modes.includes('ai')} onPress={() => toggleMode('ai')} />
        <AppText variant="small" color="textSecondary">{both ? t('bhajan.modeBoth') : ''}</AppText>
      </View>

      <SectionHeader title={t('bhajan.customize')} />
      <SpiritualCard>
        {section(t('bhajan.styleLabel'), (
          <View style={styles.wrap}>
            {STYLES.filter((st) => !ownOnly || OWN_VOICE_STYLES.includes(st.id)).map((st) => (
              <Pick key={st.id} label={t(`bhajan.style.${st.id}`)} selected={s.styleId === st.id} onPress={() => set({ styleId: st.id as StyleId })} />
            ))}
          </View>
        ))}
        <View style={styles.toggleRow}>
          <AppText style={styles.grow}>{t('bhajan.autoInst')}</AppText>
          <Toggle value={s.autoInstruments} onValueChange={(v) => set({ autoInstruments: v, instruments: v ? s.instruments : [...auto] })} accessibilityLabel={t('bhajan.autoInst')} />
        </View>
        {section(t('bhajan.instruments'), (
          <View style={styles.wrap}>
            {(s.autoInstruments ? auto : playable(INSTRUMENT_IDS)).map((i) => (
              <Pick
                key={i}
                label={t(`bhajan.inst.${i}`)}
                selected={s.autoInstruments || s.instruments.includes(i)}
                onPress={() => {
                  if (s.autoInstruments) return;
                  const has = s.instruments.includes(i);
                  set({ instruments: has ? s.instruments.filter((x) => x !== i) : [...s.instruments, i as InstrumentId] });
                }}
              />
            ))}
          </View>
        ))}
        {s.modes.includes('own') ? section(t('bhajan.enhancement'), (
          <SegmentedControl<Enhancement>
            accessibilityLabel={t('bhajan.enhancement')}
            value={s.enhancement}
            onChange={(v) => set({ enhancement: v })}
            options={[
              { value: 'natural', label: t('bhajan.enhNatural') },
              { value: 'balanced', label: t('bhajan.enhBalanced') },
              { value: 'studio', label: t('bhajan.enhStudio') },
            ]}
          />
        )) : null}
        {s.modes.includes('ai') ? section(t('bhajan.aiVoice'), (
          <View style={styles.wrap}>
            {AI_VOICES.map((v) => (
              <Pick key={v} label={t(`bhajan.voice.${v}`)} selected={s.aiVoice === v} onPress={() => set({ aiVoice: v })} />
            ))}
          </View>
        )) : null}
        <AppText variant="caption" color="textSecondary">{t('bhajan.savedNote')}</AppText>
        {s.modes.includes('ai') ? <AppText variant="caption" color="textSecondary">{t('bhajan.tuneNote')}</AppText> : null}
      </SpiritualCard>

      <SectionHeader title={t('bhajan.lyricsTitle')} subtitle={t('bhajan.lyricsHint')} />
      <FormInput label={t('bhajan.lyricsTitle')} value={lyrics} onChangeText={setLyrics} placeholder={t('bhajan.lyricsPlaceholder')} multiline />
      <SecondaryButton
        label={t('bhajan.save')}
        onPress={() => void patch({ lyrics: lyrics.trim() ? lyrics : null }).then(() => toast.show(t('bhajan.lyricsSaved')))}
      />

      <GenerationPanel ownerId={ownerId} bhajan={bhajan} onSettingsChange={(settings) => patch({ settings })} />

      <GhostButton label={t('bhajan.delete')} icon={<Trash2 size={18} color={colors.error} />} onPress={() => setConfirmDelete(true)} />

      <BottomSheet visible={renaming} onClose={() => setRenaming(false)} title={t('bhajan.renameTitle')}>
        <FormInput label={t('bhajan.renameTitle')} value={name} onChangeText={setName} maxLength={120} autoFocus />
        <PrimaryButton label={t('bhajan.save')} disabled={!name.trim()} onPress={() => { void patch({ title: name }); setRenaming(false); }} />
      </BottomSheet>
      <ConfirmationDialog
        visible={confirmDelete}
        title={t('bhajan.deleteTitle')}
        message={t('bhajan.deleteBody')}
        confirmLabel={t('bhajan.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: spacing.sm },
  list: { gap: spacing.sm },
  mode: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5, gap: 2, minHeight: 72 },
  section: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pick: { paddingHorizontal: spacing.md, minHeight: 44, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
