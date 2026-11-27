import { useMemo } from 'react';
import { useTheme } from '@/theme/ThemeProvider';
import { getMapLibre } from './maplibre';
import { getApprovedPlaces, placesToGeoJSON, type SacredPlace } from './places';

/**
 * Approved sacred-place markers as ONE GeoJSON source with one circle layer. Renders nothing while
 * the reviewed catalogue is empty (it is, today), so no unreviewed place can appear.
 */
export function PlacesLayer({ places }: { places?: readonly SacredPlace[] }) {
  const { colors, language } = useTheme();
  const ML = getMapLibre();
  const data = useMemo(() => placesToGeoJSON(places ?? getApprovedPlaces(), language), [places, language]);
  if (!ML || data.features.length === 0) return null;
  const { GeoJSONSource, Layer } = ML;
  return (
    <GeoJSONSource id="sacred-places" data={data}>
      <Layer
        id="sacred-places-dot"
        type="circle"
        paint={{
          'circle-radius': 7,
          'circle-color': colors.accent,
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        }}
      />
    </GeoJSONSource>
  );
}
