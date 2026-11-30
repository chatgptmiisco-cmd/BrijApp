import { Image, type ImageSource } from 'expo-image';
import { Search, X } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { radius, spacing, fontSizes } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { PressableScale } from '@/components/PressableScale';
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
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  clearLabel: string;
}) {
  const { colors, language } = useTheme();
  return (
    <View style={[styles.search, { backgroundColor: colors.primarySoft }]}>
      <Search size={18} color={colors.textSecondary} />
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
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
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
            style={[styles.chip, { backgroundColor: selected ? colors.primary : colors.primarySoft }]}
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

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, minHeight: 44, paddingVertical: 0 },
  clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: { minHeight: 36, borderRadius: radius.pill, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  thumb: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rowWrap: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1, gap: 2 },
});
