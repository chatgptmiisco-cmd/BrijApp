import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Anchored desktop menu. Render it next to its trigger inside a `position: relative` wrapper; it
 * closes on outside click and on Escape (keyboard users get the same exit as pointer users).
 */
export function Popover({
  open,
  onClose,
  children,
  align = 'right',
  width = 280,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  align?: 'left' | 'right';
  width?: number;
  label: string;
}) {
  const { colors, isDark } = useTheme();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <Pressable
        accessible={false}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.backdrop] as never}
        // keep the invisible click-catcher out of the tab order
        tabIndex={-1 as never}
      />
      <View
        role="dialog"
        aria-label={label}
        style={
          [
            styles.panel,
            { width, backgroundColor: colors.card, borderColor: colors.border, [align]: 0 },
            { boxShadow: isDark ? '0 18px 48px rgba(0,0,0,0.55)' : '0 18px 48px rgba(60,20,20,0.18)' },
          ] as unknown as ViewStyle
        }
      >
        {children}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // fixed so it covers the whole viewport whatever the trigger's container is
  backdrop: { position: 'fixed' as never, top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 },
  panel: {
    position: 'absolute',
    top: '100%',
    marginTop: 10,
    zIndex: 50,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 8,
    maxHeight: 460,
    overflow: 'hidden',
  },
});
