import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { guideEnabled } from '@/core/config/feature-flags';
import { useTheme } from '@/theme/ThemeProvider';
import { useGuideStore } from './guide-store';
import { shouldOffer } from './guide-logic';
import { getTour, tourCopy } from './registry';
import { useGuideText } from './useGuideText';

/**
 * A quiet card at the top of a module's first screen: "New here? See how X works." It is shown at most once per app session and per
 * day, never while another guide is open, and never again after the person waves it away twice. It never covers the screen.
 */
export function GuideOffer({ tourId }: { tourId: string }) {
  if (!guideEnabled()) return null;
  return <Offer tourId={tourId} />;
}

function Offer({ tourId }: { tourId: string }) {
  const { colors } = useTheme();
  const { lang, ui } = useGuideText();
  const tour = getTour(tourId);
  const hydrated = useGuideStore((s) => s.hydrated);
  const state = useGuideStore((s) => s.state);
  const active = useGuideStore((s) => s.active);
  const offeredId = useGuideStore((s) => s.offeredTourId);

  // The card stays up until it is answered; only one tour is offered per session.
  const eligible = !!tour && hydrated && shouldOffer(state, tour, { now: new Date(), offeredThisSession: offeredId !== null && offeredId !== tourId, tourActive: !!active });
  useEffect(() => {
    if (eligible) useGuideStore.getState().markOfferShown(tourId);
  }, [eligible, tourId]);

  if (!tour || !eligible) return null;
  const name = tourCopy(tour, lang).title;
  return (
    <View style={[styles.card, { backgroundColor: colors.primarySoft, borderColor: colors.accent }]}>
      <View style={styles.row}>
        <View style={[styles.disc, { backgroundColor: colors.card }]}>
          <Sparkles size={22} color={colors.primary} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyLarge" weight="bold">{ui('offerTitle', { name })}</AppText>
          <AppText variant="body" color="textSecondary">{ui('offerBody')}</AppText>
        </View>
      </View>
      <View style={styles.buttons}>
        <PressableScale
          onPress={() => useGuideStore.getState().dismissOffer(tour.id)}
          accessibilityRole="button"
          accessibilityLabel={ui('offerLater')}
          style={styles.later}
        >
          <AppText variant="bodyLarge" weight="bold" color="textSecondary">{ui('offerLater')}</AppText>
        </PressableScale>
        <PressableScale
          onPress={() => useGuideStore.getState().start(tour.id)}
          accessibilityRole="button"
          accessibilityLabel={ui('offerShow')}
          style={[styles.show, { backgroundColor: colors.primary }]}
        >
          <AppText variant="bodyLarge" weight="bold" color="onPrimary">{ui('offerShow')}</AppText>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1.5, padding: spacing.md, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  disc: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  buttons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  later: { minHeight: 48, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  show: { minHeight: 48, paddingHorizontal: spacing.xl, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
