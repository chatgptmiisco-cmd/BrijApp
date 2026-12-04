import { Image, type ImageSource } from 'expo-image';
import { ChevronRight, Search, X } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { radius, spacing, fontSizes } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { PressableScale } from '@/components/PressableScale';
import { SolidPin } from '@/components/SolidPin';
import { fontFamilyFor } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Small shared building blocks for the discovery-style screens (Shravan, Passport, Parivar, Seva,
 * Explore): a search field, filter chips, a themed art tile and a compact media row. They take plain
 * props, so development sample data and future published content render identically.
 */

export function SearchField({
  value,
  onChangeText,
  placeholder,
  clearLabel,
  pill = false,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  clearLabel: string;
  /** Outlined white pill (Explore) instead of the soft tinted field. */
  pill?: boolean;
}) {
  const { colors, language } = useTheme();
  return (
    <View
      style={[
        styles.search,
        pill
          ? { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, minHeight: 50 }
          : { backgroundColor: colors.primarySoft },
      ]}
    >
      <Search size={pill ? 20 : 18} color={pill ? colors.primary : colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoCorrect={false}
        style={[styles.searchInput, { color: colors.text, fontFamily: fontFamilyFor(language, 'regular'), fontSize: fontSizes.body }]}
      />
      {value !== '' ? (
        <PressableScale onPress={() => onChangeText('')} accessibilityRole="button" accessibilityLabel={clearLabel} style={styles.clear}>
          <X size={16} color={colors.textSecondary} />
        </PressableScale>
      ) : null}
    </View>
  );
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label,
  tall = false,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  /** Larger pills (44 high), as on the Shravan library. */
  tall?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      accessibilityLabel={label}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <PressableScale
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.chip, tall && styles.chipTall, { backgroundColor: selected ? colors.primary : colors.primarySoft }]}
          >
            <AppText variant="small" weight="semibold" color={selected ? 'onPrimary' : 'textSecondary'} numberOfLines={1}>
              {o.label}
            </AppText>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** A rounded tile with one of the app's own illustrations on a soft themed ground. */
export function ArtThumb({
  art,
  image,
  size = 56,
  tone = 'primarySoft',
  rounded = radius.lg,
}: {
  art: ArtName;
  /** A real artwork file when one exists for this slot; otherwise the vector illustration is shown. */
  image?: ImageSource | null;
  size?: number;
  tone?: 'primarySoft' | 'accentSoft' | 'card';
  rounded?: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.thumb, { width: size, height: size, borderRadius: rounded, backgroundColor: colors[tone] }]}>
      {image ? (
        <Image source={image} style={{ width: size, height: size }} contentFit="cover" accessible={false} />
      ) : (
        <Art name={art} width={Math.round(size * 0.78)} />
      )}
    </View>
  );
}

/** A compact list row: art tile, title, one subtitle line, optional trailing control. */
export function MediaRow({
  art,
  image,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
  badge,
}: {
  art: ArtName;
  image?: ImageSource | null;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  badge?: ReactNode;
}) {
  const { colors } = useTheme();
  const body = (
    <View style={styles.row}>
      <ArtThumb art={art} image={image ?? null} />
      <View style={styles.rowText}>
        <AppText weight="semibold" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
        {badge}
      </View>
      {trailing}
    </View>
  );
  return onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={[styles.rowWrap, { borderBottomColor: colors.border }]}
    >
      {body}
    </PressableScale>
  ) : (
    <View style={[styles.rowWrap, { borderBottomColor: colors.border }]}>{body}</View>
  );
}

/**
 * Destination / story card: a rounded thumbnail, serif title, one line (place with pin, or story length)
 * and a chevron, on a soft white card. A real image when a file exists, the vector illustration otherwise.
 */
export function PlaceCard({
  art,
  image,
  contain = false,
  title,
  place,
  line,
  trailing,
  onPress,
}: {
  art: ArtName;
  image?: ImageSource | null;
  /** Shown at the top right, above the chevron (for example a Visited tag). */
  trailing?: ReactNode;
  /** The image is a round stamp or cut-out: drawn whole on a soft ground instead of cropped. */
  contain?: boolean;
  title: string;
  /** Region name shown with a map pin. */
  place?: string;
  /** Plain second line (for example the story length). */
  line?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, place, line].filter((x) => x).join(', ')}
      style={[styles.placeCard, { backgroundColor: colors.card }]}
    >
      <View style={[styles.placeThumb, { backgroundColor: contain || !image ? colors.primarySoft : 'transparent' }]}>
        {image ? (
          <Image
            source={image}
            style={contain ? styles.placeImageContain : StyleSheet.absoluteFill}
            contentFit={contain ? 'contain' : 'cover'}
            accessible={false}
          />
        ) : (
          <Art name={art} width={60} />
        )}
      </View>
      <View style={styles.placeText}>
        <AppText variant="bodyLarge" roboto weight="medium" color="text" numberOfLines={2}>
          {title}
        </AppText>
        {place ? (
          <View style={styles.placeLine}>
            <SolidPin size={14} hole={colors.card} />
            <AppText variant="small" roboto color="text" numberOfLines={1} style={styles.placeLineText}>
              {place}
            </AppText>
          </View>
        ) : null}
        {line ? (
          <AppText variant="small" roboto color="textSecondary" numberOfLines={2}>
            {line}
          </AppText>
        ) : null}
        {trailing ? <View style={styles.placeTrailing}>{trailing}</View> : null}
      </View>
      <View style={[styles.chevCol, styles.chevColCenter]}>
        <ChevronRight size={18} color={colors.text} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, minHeight: 44, paddingVertical: 0 },
  clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: { minHeight: 36, borderRadius: radius.pill, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  chipTall: { minHeight: 44, paddingHorizontal: spacing.xl },
  thumb: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rowWrap: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1, gap: 2 },
  placeCard: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.md, paddingVertical: 7, paddingLeft: 7, paddingRight: spacing.md, borderRadius: 17 },
  placeThumb: { width: 104, minHeight: 76, alignSelf: 'stretch', borderRadius: 11, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  placeImageContain: { width: 70, height: 70 },
  placeText: { flex: 1, gap: spacing.xs, justifyContent: 'center' },
  chevCol: { alignItems: 'flex-end', justifyContent: 'space-between', paddingVertical: 2 },
  placeTrailing: { alignSelf: 'flex-start', marginTop: 2 },
  chevColCenter: { justifyContent: 'center' },
  placeLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  placeLineText: { flex: 1 },
});
