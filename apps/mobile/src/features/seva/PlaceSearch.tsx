import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MapPin, Pencil } from 'lucide-react-native';
import { radius } from '@mera-braj/design-tokens';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { FormInput } from '@/components/FormInput';
import { PressableScale } from '@/components/PressableScale';
import { useTheme } from '@/theme/ThemeProvider';
import { newSessionToken, placeParts, placesAvailable, suggestPlaces } from './places-api';
import { cleanPlaceName, type PlaceMode, PLACE_TYPES, type PlaceParts, type Suggestion } from './places-logic';

interface Props {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (v: string) => void;
  /** Which kind of place this field takes: a state, a district, a city or town, or a full address. */
  readonly mode: PlaceMode;
  /** Extra words that narrow the search (for example the chosen state), never shown in the field. */
  readonly context?: string;
  /** Called with everything the chosen place states (city and address picks fill their neighbours too). */
  readonly onPlace: (parts: PlaceParts, picked: string) => void;
  readonly multiline?: boolean;
  readonly error?: string;
  readonly required?: boolean;
}

/** A text field with a Google Places dropdown. Without a Places key it is just a text field. */
export function PlaceField({ label, value, onChangeText, mode, context, onPlace, multiline, error, required }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [res, setRes] = useState<{ q: string; items: Suggestion[]; failed: boolean } | null>(null);
  const session = useRef(newSessionToken());
  const [skip, setSkip] = useState(''); // the text a pick just wrote: it is not searched again
  const query = value.trim();
  const search = context ? `${query} ${context}` : query;

  useEffect(() => {
    if (!placesAvailable() || query.length < 2 || query === skip) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      suggestPlaces(search, session.current, ctl.signal, PLACE_TYPES[mode])
        .then((items) => setRes({ q: query, items, failed: false }))
        .catch(() => { if (!ctl.signal.aborted) setRes({ q: query, items: [], failed: true }); });
    }, 300);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [query, search, mode, skip]);

  const shown = placesAvailable() && res && res.q === query && query !== skip ? res : null;

  const pick = async (s: Suggestion) => {
    try {
      const parts = await placeParts(s.placeId, session.current);
      const text = mode === 'address' ? parts.address || s.main : cleanPlaceName(s.main);
      setSkip(text.trim());
      onChangeText(text);
      onPlace(parts, text);
      setRes(null);
      session.current = newSessionToken(); // a session ends when a place is chosen
    } catch {
      setRes({ q: query, items: [], failed: true });
    }
  };

  // The person's own words are always allowed: the list only helps. This keeps what was typed and closes the list.
  const keepTyped = () => {
    setSkip(query);
    setRes(null);
  };

  return (
    <View style={styles.wrap}>
      <FormInput label={label} value={value} onChangeText={onChangeText} multiline={multiline} error={error} required={required} maxLength={multiline ? 400 : 80} />
      {/* The suggestions sit in the page flow, under the field (not floating over the next fields): a floating list lies outside the
          field's own box, and Android does not pass taps to anything outside its parent, so the choices could not be tapped. */}
      {shown ? (
        <View style={[styles.menu, { backgroundColor: colors.card, borderColor: colors.border }]} accessibilityRole="menu">
          {shown.items.length === 0 ? (
            <AppText variant="small" color="textSecondary" style={styles.empty}>
              {t(shown.failed ? 'seva.placeError' : 'seva.placeNone')}
            </AppText>
          ) : null}
          {shown.items.length > 0 ? (
            <View>
              {shown.items.map((s, i) => (
                <PressableScale
                  key={s.placeId}
                  onPress={() => void pick(s)}
                  accessibilityRole="menuitem"
                  accessibilityLabel={[s.main, s.secondary].filter(Boolean).join(', ')}
                  style={[styles.item, i > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator } : null]}
                >
                  <MapPin size={18} color={colors.primary} />
                  <View style={styles.itemText}>
                    <AppText weight="medium" numberOfLines={1}>{s.main}</AppText>
                    {s.secondary !== '' ? <AppText variant="caption" color="textSecondary" numberOfLines={1}>{s.secondary}</AppText> : null}
                  </View>
                </PressableScale>
              ))}
            </View>
          ) : null}
          <PressableScale
            onPress={keepTyped}
            accessibilityRole="menuitem"
            accessibilityLabel={t('seva.placeUseTyped', { name: query })}
            style={[styles.item, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }]}
          >
            <Pencil size={18} color={colors.primary} />
            <View style={styles.itemText}>
              <AppText weight="medium" color="primary" numberOfLines={2}>{t('seva.placeUseTyped', { name: query })}</AppText>
            </View>
          </PressableScale>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  menu: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 52 },
  itemText: { flex: 1 },
  empty: { padding: 14 },
});
