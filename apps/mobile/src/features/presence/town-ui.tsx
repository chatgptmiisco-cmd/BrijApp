import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PressableScale } from '@/components/PressableScale';
import { TownArt } from '@/components/TownArt';
import { templeName, townName, type BrijState, type BrijTown, type Temple } from '@/core/presence/braj-towns';
import { placeArt, townArt } from '@/core/presence/place-art';
import { useTheme } from '@/theme/ThemeProvider';

/** The other script for a name: Hindi under an English/Gujarati/Hinglish title, English under a Hindi one. */
export function secondName(language: string, hi: string, en: string): string {
  return language === 'hi' ? en : hi;
}

/** Round back button for pages whose top is a picture (the stack header is hidden app-wide). */
export function RoundBack({ onDark = false, style }: { onDark?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <PressableScale
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      hitSlop={4}
      style={[styles.back, { backgroundColor: onDark ? 'rgba(255,249,243,0.9)' : colors.primarySoft }, style]}
    >
      <ChevronLeft size={24} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

export function Chip({
  label,
  icon,
  tone = 'soft',
}: {
  label: string;
  icon?: ReactNode;
  tone?: 'soft' | 'muted' | 'here';
}) {
  const { colors } = useTheme();
  const palette =
    tone === 'here'
      ? { bg: '#E3EFE9', fg: '#2C6253' }
      : tone === 'muted'
        ? { bg: colors.surface, fg: colors.textSecondary }
        : { bg: colors.primarySoft, fg: colors.primary };
  return (
    <View style={[styles.chip, { backgroundColor: palette.bg }]}>
      {tone === 'here' ? <View style={styles.hereDot} /> : null}
      {icon}
      <AppText variant="small" roboto weight="medium" maxScale={1.2} style={{ color: palette.fg }}>
        {label}
      </AppText>
    </View>
  );
}

export function stateLabel(t: (key: string) => string, state: BrijState): string {
  return t(state === 'Uttar Pradesh' ? 'presence.stateUttarPradesh' : state === 'Rajasthan' ? 'presence.stateRajasthan' : 'presence.stateHaryana');
}

/** A town in a list: its picture, both names, the state and how many places are listed. */
export function TownRow({ town, here, onPress }: { town: BrijTown; here: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const name = townName(town, language);
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${stateLabel(t, town.state)}`}
      style={[styles.card, { backgroundColor: colors.card }]}
    >
      <View style={styles.rowPic}>
        <TownArt art={townArt(town)} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.rowBody}>
        <AppText variant="bodyLarge" display weight="bold" numberOfLines={2} maxScale={1.2}>
          {name}
        </AppText>
        <AppText variant="small" roboto weight="medium" color="primary" numberOfLines={1} maxScale={1.2}>
          {secondName(language, town.hi, town.en)}
        </AppText>
        <View style={styles.inline}>
          <MapPin size={14} color={colors.primary} strokeWidth={2} />
          <AppText variant="caption" roboto color="textSecondary" numberOfLines={1} maxScale={1.2}>
            {stateLabel(t, town.state)}
          </AppText>
        </View>
        <View style={styles.chips}>
          {town.temples.length > 0 ? (
            <Chip label={t('presence.placesCount', { count: town.temples.length })} />
          ) : (
            <Chip tone="muted" label={t('presence.notAddedYet')} />
          )}
          {here ? <Chip tone="here" label={t('presence.youAreHere')} /> : null}
        </View>
      </View>
      <ChevronRight size={18} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

/** A place in a list: its picture, name and an optional second line. */
export function PlaceRow({
  temple,
  sub,
  onPress,
}: {
  temple: Temple;
  sub?: string;
  onPress: () => void;
}) {
  const { colors, language } = useTheme();
  const name = templeName(temple, language);
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${name}, ${sub}` : name} style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={[styles.rowPic, styles.rowPicShort]}>
        <TownArt art={placeArt(temple.en)} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.rowBody}>
        <AppText variant="body" display weight="bold" numberOfLines={3} maxScale={1.2}>
          {name}
        </AppText>
        {sub ? (
          <AppText variant="caption" roboto color="textSecondary" numberOfLines={1} maxScale={1.2}>
            {sub}
          </AppText>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  back: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, paddingHorizontal: 12, borderRadius: radius.pill },
  hereDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2C6253' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 7, paddingRight: 12, borderRadius: 17 },
  rowPic: { width: 104, minHeight: 104, alignSelf: 'stretch', borderRadius: 11, overflow: 'hidden' },
  rowPicShort: { minHeight: 90 },
  rowBody: { flex: 1, gap: 4, justifyContent: 'center', paddingVertical: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
});
