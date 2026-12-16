import { useRouter } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { regionLabel } from '@/core/presence/presence-service';
import { useIdentityStore } from '@/stores/identity-store';
import { usePresenceSummary } from './PresenceScreens';

/**
 * Home entry to "Near you": names the town the person is in when always-on location is on, or invites
 * them to turn it on. Shown only while signed in; nothing is shown until the state has been read.
 */
export function NearbyCard() {
  const { t } = useTranslation();
  const router = useRouter();
  const kind = useIdentityStore((s) => s.kind);
  const { summary } = usePresenceSummary();
  if (kind !== 'account' || !summary) return null;

  const town = summary.enabled ? summary.region : null;
  return (
    <View style={{ marginTop: spacing.md }}>
      <ListGroup>
        <ListRow
          icon={MapPin}
          title={
            town ? t('presence.cardTitle', { town: regionLabel(town) }) : t('presence.cardOffTitle')
          }
          subtitle={
            town
              ? t('presence.cardSub')
              : summary.enabled
                ? t('presence.outsideTown')
                : t('presence.cardOffSub')
          }
          onPress={() =>
            router.push((summary.enabled ? '/nearby' : '/settings/location-tracking') as never)
          }
        />
      </ListGroup>
    </View>
  );
}
