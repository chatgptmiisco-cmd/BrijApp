import { parsePlace, parseSuggestions, type PlaceParts, type Suggestion } from './places-logic';

/**
 * Google Places API (New), called directly with a restricted API key (EXPO_PUBLIC_GOOGLE_PLACES_API_KEY).
 * English is requested on purpose so state and district names match the directory's own filter values.
 * Without a key, place search is simply not offered and the address fields are typed by hand.
 */
const KEY = (): string => (process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ?? '').trim();
export const placesAvailable = (): boolean => KEY() !== '';

export const newSessionToken = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });

export async function suggestPlaces(input: string, sessionToken: string, signal?: AbortSignal, types?: readonly string[]): Promise<Suggestion[]> {
  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Goog-Api-Key': KEY() },
    body: JSON.stringify({ input, sessionToken, languageCode: 'en', includedRegionCodes: ['in'], ...(types?.length ? { includedPrimaryTypes: types } : {}) }),
    signal,
  });
  if (!res.ok) throw new Error(`places ${res.status}`);
  return parseSuggestions(await res.json());
}

export async function placeParts(placeId: string, sessionToken: string): Promise<PlaceParts> {
  const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en&sessionToken=${encodeURIComponent(sessionToken)}`, {
    headers: { 'X-Goog-Api-Key': KEY(), 'X-Goog-FieldMask': 'formattedAddress,addressComponents' },
  });
  if (!res.ok) throw new Error(`places ${res.status}`);
  return parsePlace(await res.json());
}
