import { CircleHelp } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { withAlpha } from '@mera-braj/design-tokens';
import { PressableScale } from '@/components/PressableScale';
import { guideEnabled } from '@/core/config/feature-flags';
import { useTheme } from '@/theme/ThemeProvider';
import { useGuideStore } from './guide-store';
import { useGuideText } from './useGuideText';

/**
 * The always-available "Help" button of a module: a question-mark circle for the page header. It opens that module's guide (continuing
 * where the person stopped), whether or not automatic guidance is switched off.
 */
export function GuideHelpButton({ tourId, onHero = false }: { tourId: string; /** On a dark/coloured banner header (e.g. My Brij Journey), to match the icon badge beside the title. */ onHero?: boolean }) {
  const { colors } = useTheme();
  const { ui } = useGuideText();
  if (!guideEnabled()) return null;
  return (
    <PressableScale
      onPress={() => useGuideStore.getState().start(tourId)}
      accessibilityRole="button"
      accessibilityLabel={ui('helpLabel')}
      hitSlop={4}
      style={[styles.btn, onHero ? [styles.heroBtn, { backgroundColor: withAlpha(colors.onHero, 0.16) }] : null]}
    >
      <CircleHelp size={22} color={onHero ? colors.onHero : colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heroBtn: { width: 46, height: 46, borderRadius: 23 },
});
