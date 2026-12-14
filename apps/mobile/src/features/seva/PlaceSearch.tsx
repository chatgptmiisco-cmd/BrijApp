import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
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
}

/** A text field with a Google Places dropdown. Without a Places key it is just a text field. */
export function PlaceField({ label, value, onChangeText, mode, context, onPlace, multiline, error }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [res, setRes] = useState<{ q: string; items: Suggestion[]; failed: boolean } | null>(null);
  const [fieldHeight, setFieldHeight] = useState(56);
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

  return (
    <View style={[styles.wrap, shown ? styles.wrapOpen : null]}>
      <View onLayout={(e) => setFieldHeight(e.nativeEvent.layout.height)}>
        <FormInput label={label} value={value} onChangeText={onChangeText} multiline={multiline} error={error} maxLength={multiline ? 400 : 80} />
      </View>
      {shown ? (
        <View style={[styles.menu, { top: fieldHeight + 4, backgroundColor: colors.card, borderColor: colors.border }]} accessibilityRole="menu">
          {shown.items.length === 0 ? (
            <AppText variant="small" color="textSecondary" style={styles.empty}>
              {t(shown.failed ? 'seva.placeError' : 'seva.placeNone')}
            </AppText>
          ) : (
            <ScrollView style={styles.menuScroll} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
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
            </ScrollView>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  wrapOpen: { zIndex: 50, elevation: 50 }, // lift this field's menu above the fields below it
  menu: {
    position: 'absolute', left: 0, right: 0, zIndex: 50,
    borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  menuScroll: { maxHeight: 264 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 52 },
  itemText: { flex: 1 },
  empty: { padding: 14 },
});
