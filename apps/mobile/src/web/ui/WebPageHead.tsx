import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { useBreakpoint } from './breakpoints';
import { Reveal } from './Reveal';
import { track } from './tracking';

/** Compact page head for working screens (lists, forms, detail): gold kicker, serif title, one line of lead and an action row. */
export function WebPageHead({ kicker, title, lead, actions }: { kicker?: string; title: string; lead?: string; actions?: ReactNode }) {
  const { colors } = useTheme();
  const { isMobile } = useBreakpoint();
  return (
    <Reveal>
      <View style={[styles.row, isMobile && styles.rowMobile]}>
        <View style={[styles.texts, isMobile && styles.textsMobile]}>
          {kicker ? (
            <AppText variant="caption" weight="bold" style={{ color: colors.accent, letterSpacing: track(2.4) }}>
              {kicker.toUpperCase()}
            </AppText>
          ) : null}
          <AppText display variant="headline" color="heading" role="heading" aria-level={1} style={isMobile ? { fontSize: 28, lineHeight: 38 } : { fontSize: 40, lineHeight: 52 }}>
            {title}
          </AppText>
          {lead ? (
            <AppText variant="bodyLarge" serif color="textSecondary" style={styles.lead}>
              {lead}
            </AppText>
          ) : null}
        </View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' },
  rowMobile: { flexDirection: 'column', alignItems: 'stretch' },
  texts: { gap: 6, flexShrink: 1, flexGrow: 1, flexBasis: 420, minWidth: 0 },
  textsMobile: { flexBasis: 'auto', flexGrow: 0 },
  lead: { maxWidth: 680, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'center' },
});
