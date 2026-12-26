import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { SkeletonLoader } from '@/components/Progress';
import { EmptyState, ErrorState } from '@/components/States';
import { useTheme } from '@/theme/ThemeProvider';
import { fetchOrg } from './seva-api';
import { type OrgDetail } from './seva-logic';
import { SevaHeader } from './seva-ui';

export const creditFor = (org: Pick<OrgDetail, 'photoCredits'>, url: string): string | null => org.photoCredits.find((c) => c.url === url)?.credit ?? null;

/** A picture shown full size with its credit. Only pictures the organisation record carries are ever shown. */
export function PhotoViewer({ url, credit, name, onClose }: { url: string | null; credit: string | null; name: string; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={url !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel={t('seva.mediaClose')} hitSlop={8} style={styles.close}>
          <X size={22} color="#FFF8F0" />
        </PressableScale>
        {url ? <Image source={{ uri: url }} contentFit="contain" style={styles.full} accessibilityLabel={name} /> : null}
        {credit ? (
          <AppText variant="small" align="center" style={styles.creditText} selectable>
            {t('seva.photoCredit', { credit })}
          </AppText>
        ) : null}
      </View>
    </Modal>
  );
}

/** "Photos and videos": a two-column grid of the organisation's pictures with their credit lines. */
export function MediaScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [org, setOrg] = useState<OrgDetail | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    void fetchOrg(id).then((r) => (r.ok ? setOrg(r.data) : setFailed(true)));
  }, [id]);

  return (
    <AppScreen edges={['top', 'bottom']} gap={14} stickyFirst>
      <SevaHeader title={t('seva.media')} subtitle={org?.name} />
      {failed ? (
        <ErrorState title={t('seva.error')} body={t('seva.errorHint')} />
      ) : org === undefined && id ? (
        <SkeletonLoader height={240} borderRadius={radius.xl} />
      ) : !org || org.photos.length === 0 ? (
        <EmptyState title={t('seva.notFound')} body={t('seva.notFoundHint')} />
      ) : (
        <>
          <View style={styles.grid}>
            {org.photos.map((u, i) => (
              <PressableScale key={u} onPress={() => setOpen(u)} accessibilityRole="button" accessibilityLabel={t('seva.mediaPhoto', { n: i + 1 })} style={styles.cell}>
                <Image source={{ uri: u }} contentFit="cover" style={[styles.tile, { backgroundColor: colors.accentSoft }]} accessible={false} />
                <AppText variant="caption" color="textSecondary" numberOfLines={2}>
                  {creditFor(org, u) ?? ' '}
                </AppText>
              </PressableScale>
            ))}
          </View>
          <AppText variant="caption" color="textSecondary" align="center">
            {t('seva.mediaHint')}
          </AppText>
          <PhotoViewer url={open} credit={open ? creditFor(org, open) : null} name={org.name} onClose={() => setOpen(null)} />
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 14 },
  cell: { width: '47.8%', gap: 6 },
  tile: { width: '100%', aspectRatio: 1, borderRadius: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,12,10,0.94)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.md },
  close: { position: 'absolute', top: 48, right: 20, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,248,240,0.16)', zIndex: 2 },
  full: { width: '100%', flex: 1 },
  creditText: { color: '#FFF8F0' },
});
