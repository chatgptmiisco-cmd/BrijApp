import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SpiritualCard } from '@/components/Cards';
import { useToast } from '@/components/Toast';
import { isGranted, type ConsentPurpose } from '@/core/consent/consent';
import { haptic } from '@/core/haptics';
import { useConsentStore } from '@/stores/consent-store';
import { useTheme } from '@/theme/ThemeProvider';

/** Optional purposes the user can control today. More are added as their features are built. */
const CONTROLS: readonly { purpose: ConsentPurpose; title: string; body: string }[] = [
  { purpose: 'analytics', title: 'privacy.analyticsTitle', body: 'privacy.analyticsBody' },
  { purpose: 'marketing', title: 'privacy.marketingTitle', body: 'privacy.marketingBody' },
];

/**
 * Consent controls. Every choice is OFF by default, independent of the others, and withdrawing is
 * exactly as easy as granting. A choice is written to the append-only ledger before the switch
 * changes, so the UI never claims a state that was not saved.
 */
export function PrivacyScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const consent = useConsentStore((s) => s.state);
  const setPurpose = useConsentStore((s) => s.setPurpose);
  const [busy, setBusy] = useState<ConsentPurpose | null>(null);

  const change = async (purpose: ConsentPurpose, granted: boolean) => {
    setBusy(purpose);
    try {
      await setPurpose(purpose, granted, 'settings');
      haptic.selection();
    } catch {
      toast.show(t('privacy.saveError'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('privacy.title')} back />
      <AppText color="textSecondary">{t('privacy.subtitle')}</AppText>
      <View style={styles.list}>
        {CONTROLS.map(({ purpose, title, body }) => {
          const granted = isGranted(consent, purpose);
          const name = t(title);
          return (
            <SpiritualCard key={purpose}>
              <View style={styles.row}>
                <View style={styles.grow}>
                  <AppText weight="semibold">{name}</AppText>
                  <AppText variant="small" color="textSecondary">
                    {t(body)}
                  </AppText>
                </View>
                <Switch
                  value={granted}
                  disabled={busy === purpose}
                  onValueChange={(next) => void change(purpose, next)}
                  accessibilityLabel={t('privacy.toggleLabel', {
                    name,
                    state: t(granted ? 'privacy.on' : 'privacy.off'),
                  })}
                  trackColor={{ true: colors.primary, false: colors.border }}
                  thumbColor={colors.card}
                />
              </View>
            </SpiritualCard>
          );
        })}
      </View>
      <AppText variant="small" color="textSecondary">
        {t('privacy.withdrawNote')}
      </AppText>
      <AppText variant="small" color="textSecondary" style={styles.note}>
        {t('privacy.nothingCollected')}
      </AppText>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginVertical: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, gap: 2 },
  note: { marginTop: spacing.sm },
});
