import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { Toggle } from '@/components/Toggle';
import { useToast } from '@/components/Toast';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { loadTrace, projectTrace, type Trace } from './track-trace';

const log = createLogger('share-card');
const CARD_W = 300;
const SHAPE_H = 150;
const EMPTY: Trace = { segments: [], pointCount: 0 };

/**
 * Share a journey as an image. The card has only what the person sees here: name, distance, date and
 * the honest source label. The shape of the route is added ONLY if they turn it on (off by default),
 * and even then it is a plain outline with no map, place names or coordinates. What is captured is
 * exactly what is on the card. Without the image modules the same text is shared instead.
 */
export function ShareCardSheet({
  visible,
  onClose,
  ownerId,
  sessionId,
  hasRoute,
  name,
  distanceText,
  dateText,
  sourceText,
  message,
}: {
  visible: boolean;
  onClose: () => void;
  ownerId: string;
  sessionId: string;
  hasRoute: boolean;
  name: string;
  distanceText: string;
  dateText: string;
  sourceText: string;
  /** Text shared when the image cannot be made. */
  message: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [withRoute, setWithRoute] = useState(false);
  const [trace, setTrace] = useState<Trace>(EMPTY);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible || !withRoute) return;
    let cancelled = false;
    void (async () => {
      try {
        const { db } = await getDatabase();
        const loaded = await loadTrace(db, ownerId, sessionId, 240);
        if (!cancelled) setTrace(loaded);
      } catch (error) {
        log.warn('could not load the route for the card', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, withRoute, ownerId, sessionId]);

  const shape = useMemo(
    () => (withRoute && trace.pointCount > 1 ? projectTrace(trace, CARD_W - spacing.lg * 2, SHAPE_H, 12) : null),
    [withRoute, trace],
  );

  const shareImage = async () => {
    const ViewShot = optionalModules.viewShot();
    const Sharing = optionalModules.sharing();
    setBusy(true);
    try {
      if (!ViewShot || !Sharing || !(await Sharing.isAvailableAsync()) || !cardRef.current) {
        onClose();
        await Share.share({ message });
        return;
      }
      const uri = await ViewShot.captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: name });
      onClose();
    } catch (error) {
      log.warn('could not share the card', error);
      toast.show(t('ui.shareImageFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('yatra.sharePreviewTitle')}>
      <View ref={cardRef} collapsable={false} style={[styles.card, { backgroundColor: colors.primarySoft }]}>
        <AppText variant="caption" weight="semibold" color="primary">
          {t('common.appName')}
        </AppText>
        <AppText variant="subtitle" numberOfLines={2}>
          {name}
        </AppText>
        {shape ? (
          <Svg width={CARD_W - spacing.lg * 2} height={SHAPE_H}>
            {shape.segments.map((segment, i) =>
              segment.length > 1 ? (
                <Path
                  key={i}
                  d={`M${segment.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`}
                  stroke={colors.primary}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : null,
            )}
            {shape.first ? <Circle cx={shape.first.x} cy={shape.first.y} r={5} fill={colors.success} /> : null}
          </Svg>
        ) : null}
        <AppText variant="metric">{distanceText}</AppText>
        <AppText variant="small" color="textSecondary">
          {`${dateText} · ${sourceText}`}
        </AppText>
      </View>

      {hasRoute ? (
        <View style={styles.row}>
          <View style={styles.grow}>
            <AppText weight="semibold">{t('ui.shareIncludeRoute')}</AppText>
            <AppText variant="caption" color="textSecondary">
              {t('ui.shareIncludeRouteHint')}
            </AppText>
          </View>
          <Toggle value={withRoute} onValueChange={setWithRoute} accessibilityLabel={t('ui.shareIncludeRoute')} />
        </View>
      ) : null}

      <AppText variant="caption" color="textSecondary">
        {t('ui.sharePrivacyImage')}
      </AppText>
      <PrimaryButton label={t('ui.shareImage')} loading={busy} onPress={() => void shareImage()} />
      <SecondaryButton label={t('common.cancel')} onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_W, alignSelf: 'center', borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
});
