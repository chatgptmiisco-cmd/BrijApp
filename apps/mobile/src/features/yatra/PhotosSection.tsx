import { Image } from 'expo-image';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { DestructiveButton, SecondaryButton } from '@/components/Buttons';
import { PressableScale } from '@/components/PressableScale';
import { useToast } from '@/components/Toast';
import { getDatabase } from '@/core/storage/database';
import { listPhotos, MAX_PHOTOS_PER_JOURNEY, type PhotoRecord } from './media-sql';
import { photosAvailable, photoUri, pickAndAddPhoto, removeJourneyPhoto } from './photo-service';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Photos of a saved journey: thumbnails, add from the library and remove. Stored only on this phone,
 * with location metadata stripped. If this build has no photo support the section says so instead of
 * showing a button that cannot work.
 */
export function PhotosSection({ ownerId, sessionId }: { ownerId: string; sessionId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { colors } = useTheme();
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<PhotoRecord | null>(null);
  const supported = photosAvailable();

  const reload = useCallback(async () => {
    try {
      const { db } = await getDatabase();
      setPhotos(await listPhotos(db, ownerId, sessionId));
    } catch {
      // the section simply shows nothing if the list cannot be read
    }
  }, [ownerId, sessionId]);

  useEffect(() => {
    let active = true;
    getDatabase()
      .then(({ db }) => listPhotos(db, ownerId, sessionId))
      .then((rows) => {
        if (active) setPhotos(rows);
      })
      .catch(() => {
        // the section simply shows nothing if the list cannot be read
      });
    return () => {
      active = false;
    };
  }, [ownerId, sessionId]);

  const add = async () => {
    setBusy(true);
    try {
      const result = await pickAndAddPhoto(ownerId, sessionId);
      if (result.ok) await reload();
      else if (result.reason === 'LIMIT') toast.show(t('ui.photosLimit'), 'error');
      else if (result.reason === 'UNAVAILABLE') toast.show(t('ui.photosUnavailable'), 'error');
      else if (result.reason !== 'CANCELLED') toast.show(t('ui.photosError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photo: PhotoRecord) => {
    setViewing(null);
    if (await removeJourneyPhoto(ownerId, photo.id)) await reload();
  };

  const viewingUri = viewing ? photoUri(ownerId, viewing.fileName) : null;

  return (
    <View style={styles.wrap}>
      <AppText variant="subtitle" accessibilityRole="header">
        {t('ui.photosTitle')}
      </AppText>
      {!supported ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.photosUnavailable')}
        </AppText>
      ) : (
        <>
          {photos.length === 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('ui.photosEmpty')}
            </AppText>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {photos.map((photo, i) => {
                const uri = photoUri(ownerId, photo.fileName);
                return (
                  <PressableScale
                    key={photo.id}
                    onPress={() => setViewing(photo)}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={`${t('ui.photosTitle')} ${i + 1}`}
                    style={[styles.thumb, { backgroundColor: colors.surface }]}
                  >
                    {uri ? <Image source={{ uri }} style={styles.image} contentFit="cover" /> : null}
                  </PressableScale>
                );
              })}
            </ScrollView>
          )}
          {photos.length < MAX_PHOTOS_PER_JOURNEY ? (
            <SecondaryButton
              size="sm"
              label={t('ui.photosAdd')}
              icon={<ImagePlus size={18} color={colors.primary} />}
              loading={busy}
              onPress={() => void add()}
            />
          ) : (
            <AppText variant="caption" color="textSecondary">
              {t('ui.photosLimit')}
            </AppText>
          )}
        </>
      )}

      <BottomSheet visible={viewing !== null} onClose={() => setViewing(null)} title={t('ui.photosTitle')}>
        {viewingUri ? (
          <Image source={{ uri: viewingUri }} style={styles.preview} contentFit="contain" accessible={false} />
        ) : null}
        {viewing ? (
          <DestructiveButton
            label={t('ui.photosRemove')}
            icon={<Trash2 size={18} color={colors.error} />}
            onPress={() => void remove(viewing)}
          />
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { gap: spacing.sm },
  thumb: { width: 88, height: 88, borderRadius: radius.lg, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  preview: { width: '100%', height: 320, borderRadius: radius.lg },
});
