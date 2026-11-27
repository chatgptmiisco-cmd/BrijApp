import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { loadTrace, projectTrace, type Trace } from './track-trace';

const log = createLogger('track-trace');
const DEFAULT_HEIGHT = 190;
const PADDING = 26;
const EMPTY: Trace = { segments: [], pointCount: 0 };

/**
 * The path of the journey so far, drawn from the REAL stored GPS points (no map tiles, no
 * interpolation). Segments are drawn separately, so a pause or gap is a visible break, never a
 * connecting line. Redraws whenever the number of stored points changes.
 */
export function TrackTrace({
  ownerId,
  sessionId,
  pointVersion,
  height = DEFAULT_HEIGHT,
}: {
  ownerId: string;
  sessionId: string;
  /** Changes whenever new points were stored (the journey's accepted-point count). */
  pointVersion: number;
  /** Canvas height. The recording screen gives it about a third of the display (map-first layout). */
  height?: number;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [trace, setTrace] = useState<Trace>(EMPTY);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { db } = await getDatabase();
        const loaded = await loadTrace(db, ownerId, sessionId);
        if (!cancelled) setTrace(loaded);
      } catch (error) {
        log.warn('could not load the path', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ownerId, sessionId, pointVersion]);

  const projected = useMemo(
    () => (width > 0 ? projectTrace(trace, width, height, PADDING) : null),
    [trace, width, height],
  );
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const empty = trace.pointCount === 0;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <AppText variant="bodyLarge" weight="bold">
          {t('ui.pathTitle')}
        </AppText>
        {!empty ? (
          <AppText variant="caption" color="textSecondary">
            {t('ui.pathPoints', { count: trace.pointCount })}
          </AppText>
        ) : null}
      </View>
      <View
        onLayout={onLayout}
        style={[styles.canvas, { height, backgroundColor: colors.primarySoft }]}
        accessible
        accessibilityLabel={
          empty ? t('ui.pathWaiting') : `${t('ui.pathTitle')}: ${t('ui.pathPoints', { count: trace.pointCount })}`
        }
      >
        {projected && width > 0 ? (
          <Svg width={width} height={height}>
            {projected.segments.map((segment, i) =>
              segment.length > 1 ? (
                <Path
                  key={i}
                  d={`M${segment.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')}`}
                  stroke={colors.primary}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : segment[0] ? (
                <Circle key={i} cx={segment[0].x} cy={segment[0].y} r={3} fill={colors.primary} />
              ) : null,
            )}
            {projected.first ? (
              <Circle
                cx={projected.first.x}
                cy={projected.first.y}
                r={6}
                fill={colors.card}
                stroke={colors.success}
                strokeWidth={3}
              />
            ) : null}
            {projected.last ? (
              <>
                <Circle cx={projected.last.x} cy={projected.last.y} r={11} fill={colors.primary} opacity={0.2} />
                <Circle cx={projected.last.x} cy={projected.last.y} r={6} fill={colors.primary} />
              </>
            ) : null}
          </Svg>
        ) : null}
        {empty ? (
          <View style={styles.empty} pointerEvents="none">
            <AppText variant="small" color="textSecondary" align="center">
              {t('ui.pathWaiting')}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="caption" color="textSecondary">
        {t('ui.pathNoMap')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  canvas: { borderRadius: radius.xl, overflow: 'hidden' },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
});
