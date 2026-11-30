import { Image, type ImageSource } from 'expo-image';
import { type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { Art } from '@/components/art/Art';
import { type ArtName } from '@/components/art/svg';
import { PressableScale } from '@/components/PressableScale';
import { StatusPill } from '@/components/StatusPill';
import { useTheme } from '@/theme/ThemeProvider';

interface ActionTileProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  /** Faint illustration tucked into the corner (decorative). */
  art?: ArtName;
  /** Real artwork for this tile when a file exists (from the artwork registry); the vector `art` is the fallback. */
  image?: ImageSource | null;
  tone?: 'tint' | 'accent' | 'plain';
  status?: string;
  onPress: () => void;
  accessibilityHint?: string;
}

/** Square-ish action tile: icon well, short title, one line of copy, optional corner motif. */
export function ActionTile({
  title,
  subtitle,
  icon: Icon,
  art,
  image,
  tone = 'tint',
  status,
  onPress,
  accessibilityHint,
}: ActionTileProps) {
  const { colors } = useTheme();
  const background =
    tone === 'tint' ? colors.primarySoft : tone === 'accent' ? colors.accentSoft : colors.card;
  return (
    <PressableScale
      onPress={onPress}
      feedback
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={status ? `${title}. ${status}` : title}
      accessibilityHint={accessibilityHint ?? subtitle}
      style={[
        styles.tile,
        { backgroundColor: background },
        tone === 'plain' && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
      ]}
    >
      {image ? (
        <View pointerEvents="none" style={styles.art}>
          <Image source={image} style={styles.artImage} contentFit="contain" accessible={false} />
        </View>
      ) : art ? (
        <View pointerEvents="none" style={styles.art}>
          <Art name={art} width={92} opacity={0.9} />
        </View>
      ) : null}
      <View style={[styles.iconWell, { backgroundColor: colors.card }]}>
        <Icon size={20} color={colors.primary} strokeWidth={2} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyLarge" weight="bold" numberOfLines={2}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary" numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {status ? <StatusPill label={status} dot={false} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 168,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    overflow: 'hidden',
  },
  art: { position: 'absolute', right: -14, bottom: -14, opacity: 0.55 },
  artImage: { width: 112, height: 112 },
  iconWell: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.xxs, flex: 1 },
});
