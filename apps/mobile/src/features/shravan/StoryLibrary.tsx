import { randomUUID } from 'expo-crypto';
import { Play, Square } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { resolveAudioLanguage } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useTheme } from '@/theme/ThemeProvider';
import { recordListen } from './listening-sql';
import { pickLocalized } from '@/core/content/content-types';
import { useContentList } from '@/core/content/content-service';
import { hasVoiceFor, speechLanguageFor } from './stories';

const log = createLogger('shravan-stories');
const nowMs = () => Date.now();

/**
 * SAMPLE stories read aloud by the phone's own text-to-speech voice. The text is unreviewed placeholder
 * content (see stories.ts) and the voice is the phone's, not a recording, so the screen says so. No
 * location is used. If the phone has no voice for the chosen language, the text can still be read.
 */
export function StoryLibrary() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const audioPref = usePreferencesStore((s) => s.audioLanguage);
  const lang = resolveAudioLanguage(audioPref, language);
  const speech = optionalModules.speech();
  const { items: stories, loaded } = useContentList('story');
  const [playing, setPlaying] = useState<string | null>(null);
  const [voiceOk, setVoiceOk] = useState<boolean | null>(null);
  const session = useRef<{ id: string; storyId: string; startedAt: string; startedMs: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!speech) return;
      try {
        const voices = await speech.getAvailableVoicesAsync();
        if (!cancelled) setVoiceOk(hasVoiceFor(voices, speechLanguageFor(lang)));
      } catch {
        if (!cancelled) setVoiceOk(null); // unknown: try anyway
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [speech, lang]);

  const finish = useCallback(async (completed: boolean) => {
    const s = session.current;
    session.current = null;
    setPlaying(null);
    if (!s) return;
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      await recordListen(db, owner.id, {
        id: s.id,
        itemId: s.storyId,
        startedAt: s.startedAt,
        playedMs: nowMs() - s.startedMs,
        completed,
        isFixture: true, // sample content never counts as real devotional listening
      });
    } catch (error) {
      log.warn('could not save the listening record', error);
    }
  }, []);

  useEffect(() => {
    return () => {
      void speech?.stop();
      session.current = null;
    };
  }, [speech]);

  const play = async (storyId: string, text: string) => {
    if (!speech) return;
    if (session.current) {
      await speech.stop();
      await finish(false);
    }
    session.current = { id: randomUUID(), storyId, startedAt: new Date().toISOString(), startedMs: nowMs() };
    setPlaying(storyId);
    speech.speak(text, {
      language: speechLanguageFor(lang),
      onDone: () => void finish(true),
      onStopped: () => void finish(false),
      onError: () => void finish(false),
    });
  };

  const stop = async () => {
    await speech?.stop();
  };

  return (
    <View style={styles.wrap}>
      <StatusPill label={t('ui.storiesSampleTag')} tone="warning" />
      <AppText variant="small" color="textSecondary">
        {t('ui.storiesSampleNote')}
      </AppText>
      {!speech ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.storiesNoSpeechModule')}
        </AppText>
      ) : voiceOk === false ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.storiesNoVoice')}
        </AppText>
      ) : null}

      {loaded && stories.length === 0 ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.contentEmptyHint')}
        </AppText>
      ) : null}

      {stories.map((item) => {
        const story = { id: item.id, region: String(item.data.region ?? ''), title: pickLocalized(item.data, 'title', lang), body: pickLocalized(item.data, 'body', lang), sample: item.sample };
        const active = playing === story.id;
        return (
          <View key={story.id} style={[styles.card, { backgroundColor: colors.card }]}>
            <AppText variant="caption" color="textSecondary">
              {story.region}
            </AppText>
            <AppText variant="bodyLarge" weight="bold" accessibilityRole="header">
              {story.title}
            </AppText>
            {story.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
            <AppText color="textSecondary">{story.body}</AppText>
            {speech && voiceOk !== false ? (
              active ? (
                <SecondaryButton
                  label={t('ui.shravanStop')}
                  icon={<Square size={18} color={colors.primary} />}
                  onPress={() => void stop()}
                />
              ) : (
                <PrimaryButton
                  label={t('ui.storiesListen')}
                  icon={<Play size={20} color={colors.onPrimary} />}
                  onPress={() => void play(story.id, story.body)}
                />
              )
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
});
