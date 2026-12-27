import { Image } from 'expo-image';
import { User } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';

/** Up to two initials from a display name ("Asha Devi" -> "AD"); empty when there is no usable name. */
export function initialsOf(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = Array.from(parts[0]!)[0] ?? '';
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1]!)[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Web profile picture: the photo when there is one, otherwise the person's initials, otherwise a person icon. */
export function WebAvatar({ size, uri, name }: { size: number; uri?: string | null; name?: string | null }) {
  const { colors } = useTheme();
  const initials = initialsOf(name);
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary }]} accessible={false}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" style={{ width: size, height: size }} accessible={false} />
      ) : initials ? (
        <AppText display color="onPrimary" weight="bold" style={{ fontSize: Math.round(size * 0.38), lineHeight: Math.round(size * 0.5) }}>
          {initials}
        </AppText>
      ) : (
        <User size={Math.round(size * 0.5)} color={colors.onPrimary} strokeWidth={1.8} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
