import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { WebPage } from './WebPage';
import { Panel } from './Panel';

/** Centred form page: title, optional lead and the form in one panel, with an optional aside (help, preview) to its right on wide screens. */
export function WebFormPage({ title, lead, children, aside, maxWidth = 880 }: { title: string; lead?: string; children: ReactNode; aside?: ReactNode; maxWidth?: number }) {
  return (
    <WebPage maxWidth={maxWidth}>
      <View style={styles.head}>
        <AppText display variant="headline" color="heading" accessibilityRole="header" style={styles.title}>{title}</AppText>
        {lead ? <AppText variant="bodyLarge" color="textSecondary" serif>{lead}</AppText> : null}
      </View>
      <View style={styles.body}>
        <Panel style={styles.main}>{children}</Panel>
        {aside ? <View style={styles.aside}>{aside}</View> : null}
      </View>
    </WebPage>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  title: { fontSize: 38, lineHeight: 48 },
  body: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start', marginTop: -20 },
  main: { flexGrow: 1, flexBasis: 480, maxWidth: '100%', minWidth: 0, gap: 18 },
  aside: { flexBasis: 280, flexGrow: 1, maxWidth: '100%', gap: 16 },
});
