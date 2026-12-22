import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Footprints, Headphones, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { artwork } from '@/theme/artwork';
import { type ArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

/** A round picture with a gold ring. */
function Medal({ art, size, style }: { art: ArtworkKey; size: number; style: object }) {
  const { colors } = useTheme();
  const source = artwork(art);
  return (
    <View style={[styles.medal, { width: size, height: size, borderRadius: size / 2, borderColor: colors.accent, backgroundColor: colors.primarySoft }, style]} accessible={false}>
      {source ? <Image source={source} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : null}
    </View>
  );
}

/** A painted arch with four round pictures around it. */
function Hero() {
  const { colors } = useTheme();
  const arch = artwork('heroRadhaKrishna');
  return (
    <View style={styles.hero} accessible={false}>
      <View style={[styles.arch, { borderColor: colors.accent, backgroundColor: colors.primarySoft }]}>
        {arch ? <Image source={arch} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : null}
      </View>
      <Medal art="story.radha-kund" size={56} style={{ left: 28, top: 10 }} />
      <Medal art="story.mansi-ganga" size={56} style={{ right: 28, top: 10 }} />
      <Medal art="story.giriraj" size={70} style={{ left: 6, top: 96 }} />
      <Medal art="place.banke-bihari" size={70} style={{ right: 6, top: 96 }} />
    </View>
  );
}

/** Step 3: a brief introduction. A painted arch, then three short points, no marketing. */
export default function IntroStep() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const points = [
    { icon: Footprints, title: t('onboarding.introPoint1Title'), body: t('onboarding.introPoint1Body') },
    { icon: Headphones, title: t('onboarding.introPoint2Title'), body: t('onboarding.introPoint2Body') },
    { icon: Users, title: t('onboarding.introPoint3Title'), body: t('onboarding.introPoint3Body') },
  ];
  return (
    <OnboardingFrame
      step={3}
      centered
      illustration={<Hero />}
      title={t('onboarding.introTitle')}
      ctaLabel={t('onboarding.next')}
      onCta={() => router.push('/start')}
      onSkip={() => router.push('/start')}
    >
      <View>
        {points.map(({ icon: Icon, title, body }, index) => (
          <View key={title}>
            <View style={styles.row} accessible accessibilityLabel={`${title}. ${body}`}>
              <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
                <Icon size={26} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={styles.text}>
                <AppText variant="bodyLarge" weight="semibold">{title}</AppText>
                <AppText variant="small" color="textSecondary">{body}</AppText>
              </View>
            </View>
            {index < points.length - 1 ? <View style={[styles.separator, { backgroundColor: colors.separator }]} /> : null}
          </View>
        ))}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  hero: { height: 196, alignSelf: 'stretch', alignItems: 'center' },
  arch: { width: 150, height: 186, marginTop: 6, borderTopLeftRadius: 75, borderTopRightRadius: 75, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, borderWidth: 2.5, overflow: 'hidden' },
  medal: { position: 'absolute', borderWidth: 2, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', paddingVertical: spacing.md },
  iconWrap: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 56 + spacing.lg },
});
