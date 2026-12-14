// Pure helpers for Google Places (New) responses. No network here.
export interface PlaceParts {
  readonly state: string;
  readonly district: string;
  readonly city: string;
  readonly address: string;
  readonly pincode: string;
}

interface AddressComponent { readonly longText?: string; readonly types?: readonly string[] }
export interface PlaceDetails { readonly formattedAddress?: string; readonly addressComponents?: readonly AddressComponent[] }

const part = (cs: readonly AddressComponent[], ...types: string[]): string => {
  for (const t of types) {
    const c = cs.find((x) => x.types?.includes(t));
    if (c?.longText) return c.longText.trim();
  }
  return '';
};

/** State, district, city, PIN and the full address from a Places "details" response. Anything the place does not state stays empty. */
export function parsePlace(d: PlaceDetails): PlaceParts {
  const cs = d.addressComponents ?? [];
  const pin = part(cs, 'postal_code').replace(/\D/g, '').slice(0, 6);
  return {
    state: part(cs, 'administrative_area_level_1'),
    district: part(cs, 'administrative_area_level_2', 'administrative_area_level_3'),
    city: part(cs, 'locality', 'postal_town', 'sublocality_level_1', 'administrative_area_level_3'),
    address: (d.formattedAddress ?? '').trim(),
    pincode: pin,
  };
}

export interface Suggestion { readonly placeId: string; readonly main: string; readonly secondary: string }

/** Suggestions from a Places "autocomplete" response. */
export function parseSuggestions(json: unknown): Suggestion[] {
  const list = (json as { suggestions?: { placePrediction?: Record<string, unknown> }[] } | null)?.suggestions ?? [];
  const out: Suggestion[] = [];
  for (const s of list) {
    const p = s.placePrediction as { placeId?: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } | undefined;
    if (!p?.placeId) continue;
    const main = p.structuredFormat?.mainText?.text ?? p.text?.text ?? '';
    if (main === '') continue;
    out.push({ placeId: p.placeId, main, secondary: p.structuredFormat?.secondaryText?.text ?? '' });
  }
  return out.slice(0, 6);
}

export type PlaceMode = 'state' | 'district' | 'city' | 'address';

/** Google place types that each field asks for (an address field takes any place). */
export const PLACE_TYPES: Record<PlaceMode, readonly string[] | undefined> = {
  state: ['administrative_area_level_1'],
  district: ['administrative_area_level_2'],
  city: ['locality', 'sublocality_level_1', 'administrative_area_level_3'],
  address: undefined,
};

/** "Mathura District" and "Agra Division" are stored as "Mathura" and "Agra", matching the directory's own names. */
export const cleanPlaceName = (s: string): string => s.replace(/\s+(district|division)$/i, '').trim();
