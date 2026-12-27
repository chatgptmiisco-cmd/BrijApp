import { X } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { WebPressable } from './WebPressable';

/**
 * Web-native modal. On a desktop or tablet it is a centred card (scrim, soft shadow, serif title, close button);
 * on a phone-sized browser it is a bottom sheet. The browser's Modal gives focus trapping and Escape. `side`
 * turns it into a right-hand contextual panel instead of a centred card.
 */
export function WebDialog({
  visible,
  onClose,
  title,
  children,
  width = 560,
  side = false,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  width?: number;
  side?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, isDark } = useTheme();
  const { width: vw, height: vh } = useWindowDimensions();
  const phone = vw < 768;
  if (!visible) return null;
  const shadow = { boxShadow: isDark ? '0 30px 80px rgba(0,0,0,0.6)' : '0 30px 80px rgba(50,15,20,0.28)' } as never;
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={[styles.root, side && !phone ? styles.rootSide : phone ? styles.rootPhone : styles.rootCentre]}>
        <View {...({ dataSet: { mb: 'scrim' } } as object)} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}>
          <WebPressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} {...({ tabIndex: -1 } as object)} />
        </View>
        <View
          role="dialog"
          aria-modal
          aria-label={title}
          {...({ dataSet: { mb: phone ? 'sheet' : 'dialog' } } as object)}
          style={[
            styles.card,
            shadow,
            { backgroundColor: colors.card, maxHeight: vh - (phone ? 48 : 96) },
            phone ? styles.cardPhone : side ? [styles.cardSide, { width: Math.min(width, 520), maxHeight: vh }] : { width, maxWidth: vw - 48 },
          ]}
        >
          <View style={styles.head}>
            {title ? (
              <AppText display variant="title" color="heading" role="heading" aria-level={2} style={styles.title}>
                {title}
              </AppText>
            ) : (
              <View style={styles.title} />
            )}
            <WebPressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={({ hovered, focused }) => [styles.close, hovered && { backgroundColor: colors.primarySoft }, focused && ({ outline: `2px solid ${colors.primary}` } as never)]}
            >
              <X size={20} color={colors.text} />
            </WebPressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootCentre: { alignItems: 'center', justifyContent: 'center' },
  rootSide: { alignItems: 'flex-end' },
  rootPhone: { justifyContent: 'flex-end' },
  card: { borderRadius: 28, overflow: 'hidden' },
  cardPhone: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, width: '100%' },
  cardSide: { height: '100%', borderRadius: 0, borderTopLeftRadius: 28, borderBottomLeftRadius: 28 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20, paddingLeft: 28, paddingRight: 16 },
  title: { flex: 1 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 14, paddingHorizontal: 28, paddingTop: 12, paddingBottom: 28 },
});
