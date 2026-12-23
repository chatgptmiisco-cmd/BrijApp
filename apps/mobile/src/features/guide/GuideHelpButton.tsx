import { CircleHelp } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { PressableScale } from '@/components/PressableScale';
import { guideEnabled } from '@/core/config/feature-flags';
import { useTheme } from '@/theme/ThemeProvider';
import { useGuideStore } from './guide-store';
import { useGuideText } from './useGuideText';

/**
 * The always-available "Help" button of a module: a question-mark circle for the page header. It opens that module's guide (continuing
 * where the person stopped), whether or not automatic guidance is switched off.
 */
export function GuideHelpButton({ tourId }: { tourId: string }) {
  const { colors } = useTheme();
  const { ui } = useGuideText();
  if (!guideEnabled()) return null;
  return (
    <PressableScale
      onPress={() => useGuideStore.getState().start(tourId)}
      accessibilityRole="button"
      accessibilityLabel={ui('helpLabel')}
      hitSlop={4}
      style={[styles.btn, { backgroundColor: colors.primarySoft }]}
    >
      <CircleHelp size={22} color={colors.primary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
