import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { ModuleCard } from '@/features/modules/ModuleCard';

/**
 * Explore ("Braj Darshan"): gateway to places and audio. Phase 02 offers the two modules that live
 * here (Shravan and Passport); the place catalogue and map arrive with Phases 05 and 08.
 */
export function ExploreScreen() {
  const { t } = useTranslation();
  return (
    <AppScreen>
      <AppHeader title={t('nav.explore')} />
      <AppText color="textSecondary" style={styles.intro}>
        {t('home.modulesSubtitle')}
      </AppText>
      <View style={styles.row}>
        <View style={styles.cell}>
          <ModuleCard module="shravan" />
        </View>
        <View style={styles.cell}>
          <ModuleCard module="passport" />
        </View>
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  cell: { flex: 1 },
});
