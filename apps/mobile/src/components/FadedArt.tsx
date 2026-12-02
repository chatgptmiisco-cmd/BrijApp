import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import { withAlpha } from '@mera-braj/design-tokens';
import { artworkAspect } from '@/theme/artwork';

/**
 * A painting that melts into the surface behind it: the image sits in a corner at its real proportions
 * and is veiled with the surface colour from the left and the top, so there is never a visible rectangle
 * and text placed on the open side stays readable. `object` mode is for transparent cut-outs (no veil).
 */
export function FadedArt({
  source,
  surface,
  width = '58%',
  anchor = 'bottom',
  object = false,
  opacity = 1,
}: {
  source: ImageSource;
  /** The colour of the surface the art sits on (the veil colour). */
  surface: string;
  width?: DimensionValue;
  /** `bottom`: bottom-right corner at natural height. `fill`: full height on the right. */
  anchor?: 'bottom' | 'fill';
  object?: boolean;
  opacity?: number;
}) {
  const aspect = artworkAspect(source);
  const box =
    anchor === 'fill'
      ? ({ top: 0, bottom: 0, right: 0, width } as const)
      : ({ bottom: 0, right: 0, width, aspectRatio: aspect } as const);
  return (
    <View pointerEvents="none" style={[styles.box, box, { opacity }]}>
      <Image
        source={source}
        contentFit={object ? 'contain' : 'cover'}
        contentPosition={object ? 'bottom right' : 'right center'}
        style={StyleSheet.absoluteFill}
        accessible={false}
      />
      {object ? null : (
        <>
          <LinearGradient
            colors={[surface, withAlpha(surface, 0.7), withAlpha(surface, 0)]}
            locations={[0.18, 0.42, 0.82]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          {anchor === 'bottom' ? (
            <LinearGradient
              colors={[surface, withAlpha(surface, 0)]}
              locations={[0, 0.5]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute' } });
