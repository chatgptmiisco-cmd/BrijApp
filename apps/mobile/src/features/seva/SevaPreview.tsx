import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { useChoices, useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * DEVELOPMENT PREVIEW of Seva. NGOs and campaigns come from the content library. An NGO is shown as
 * "Not verified" unless the owner set it verified. "I am interested" is saved on THIS phone only and
 * tells nobody. There is no donation, payment or contact with an organisation.
 */
export function SevaPreview() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const { items: ngos, loaded } = useContentList('ngo');
  const { items: campaigns } = useContentList('campaign');
  const interest = useChoices('seva_interest');

  return (
    <View style={styles.wrap}>
      <StatusPill label={t('ui.devPreviewBanner')} tone="warning" />
      <AppText color="textSecondary">{t('ui.sevaPreviewNote')}</AppText>

      {loaded && ngos.length === 0 ? <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText> : null}

      {ngos.map((n) => {
        const mine = campaigns.filter((c) => c.data.ngo === n.id);
        return (
          <View key={n.id} style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.tags}>
              <StatusPill label={String(n.data.city ?? '')} tone="primary" />
              <StatusPill label={n.data.verified === true ? t('ui.sevaVerified') : t('ui.sevaNotVerified')} tone={n.data.verified === true ? 'success' : 'neutral'} />
              {n.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
            </View>
            <AppText variant="bodyLarge" weight="bold">
              {pickLocalized(n.data, 'name', language)}
            </AppText>
            <AppText color="textSecondary">{pickLocalized(n.data, 'about', language)}</AppText>

            <AppText weight="semibold">{t('ui.campaignsTitle')}</AppText>
            {mine.length === 0 ? (
              <AppText variant="small" color="textSecondary">
                {t('ui.noCampaigns')}
              </AppText>
            ) : (
              mine.map((c) => {
                const interested = interest.chosen.has(c.id);
                return (
                  <View key={c.id} style={styles.campaign}>
                    <AppText weight="semibold">{pickLocalized(c.data, 'title', language)}</AppText>
                    <AppText variant="small" color="textSecondary">
                      {pickLocalized(c.data, 'about', language)}
                    </AppText>
                    {c.data.goal ? (
                      <AppText variant="small" color="textSecondary">{`${t('ui.campaignGoal')}: ${String(c.data.goal)}`}</AppText>
                    ) : null}
                    {c.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
                    {interested ? (
                      <SecondaryButton size="sm" label={t('ui.sevaInterested')} onPress={() => void interest.toggle(c.id)} />
                    ) : (
                      <PrimaryButton size="sm" label={t('ui.sevaInterest')} onPress={() => void interest.toggle(c.id)} />
                    )}
                  </View>
                );
              })
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  campaign: { gap: spacing.xs, paddingTop: spacing.sm },
});
