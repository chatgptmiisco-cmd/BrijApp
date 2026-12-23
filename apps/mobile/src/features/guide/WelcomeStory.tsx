import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { Hero } from '@/features/onboarding/IntroArt';
import { artwork } from '@/theme/artwork';
import type { ArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';
import { useGuideStore } from './guide-store';
import type { GuideUiKey } from './guide-ui-copy';
import { useGuideText } from './useGuideText';

const MODULES: readonly { art: ArtworkKey; name: GuideUiKey; sub: GuideUiKey }[] = [
  { art: 'tile.journey', name: 'm_yatra', sub: 'm_yatraSub' },
  { art: 'tile.shravan', name: 'm_shravan', sub: 'm_shravanSub' },
  { art: 'tile.passport', name: 'm_passport', sub: 'm_passportSub' },
  { art: 'tile.sankalp', name: 'm_sankalp', sub: 'm_sankalpSub' },
  { art: 'tile.parivar', name: 'm_parivar', sub: 'm_parivarSub' },
  { art: 'tile.seva', name: 'm_seva', sub: 'm_sevaSub' },
];

/**
 * Step 3 of first-run set-up with the guide system on: three calm panels (welcome, the six parts of the app, an offer to be shown
 * around). Nothing is forced: Skip is always there, and the walk-through is only started if the person says yes.
 */
export function WelcomeStory() {
  const router = useRouter();
  const { colors } = useTheme();
  const { ui } = useGuideText();
  const [panel, setPanel] = useState(0);

  const finish = (wantsTour: boolean) => {
    useGuideStore.getState().completeWelcome(wantsTour);
    router.push('/start');
  };

  if (panel === 0) {
    return (
      <OnboardingFrame step={3} centered illustration={<Hero />} title={ui('w1Title')} subtitle={ui('w1Body')} ctaLabel={ui('next')} onCta={() => setPanel(1)} onSkip={() => finish(false)}>
        {null}
      </OnboardingFrame>
    );
  }
  if (panel === 1) {
    return (
      <OnboardingFrame step={3} title={ui('w2Title')} subtitle={ui('w2Body')} ctaLabel={ui('next')} onCta={() => setPanel(2)} onSkip={() => finish(false)} onBack={() => setPanel(0)}>
        <View style={styles.list}>
          {MODULES.map((m) => {
            const source = artwork(m.art);
            return (
              <View key={m.name} style={styles.row} accessible accessibilityLabel={`${ui(m.name)}. ${ui(m.sub)}`}>
                <View style={[styles.medal, { borderColor: colors.accent, backgroundColor: colors.primarySoft }]}>
                  {source ? <Image source={source} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : null}
                </View>
                <View style={styles.text}>
                  <AppText variant="subtitle" weight="bold">{ui(m.name)}</AppText>
                  <AppText variant="bodyLarge" color="textSecondary">{ui(m.sub)}</AppText>
                </View>
              </View>
            );
          })}
        </View>
      </OnboardingFrame>
    );
  }
  return (
    <OnboardingFrame
      step={3}
      centered
      illustration={
        <View style={[styles.spark, { backgroundColor: colors.primarySoft, borderColor: colors.accent }]} accessible={false}>
          <Sparkles size={44} color={colors.primary} />
        </View>
      }
      title={ui('w3Title')}
      subtitle={ui('w3Body')}
      ctaLabel={ui('w3Yes')}
      onCta={() => finish(true)}
      onBack={() => setPanel(1)}
      below={
        <>
          <SecondaryButton label={ui('w3No')} onPress={() => finish(false)} />
          <AppText variant="bodyLarge" color="textSecondary" align="center">{ui('w3Note')}</AppText>
        </>
      }
    >
      {null}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  medal: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, overflow: 'hidden' },
  text: { flex: 1, gap: 2 },
  spark: { width: 110, height: 110, borderRadius: 55, borderWidth: 2.5, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
