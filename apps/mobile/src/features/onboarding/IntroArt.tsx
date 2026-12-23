import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { artwork } from '@/theme/artwork';
import { type ArtworkKey } from '@/theme/artwork-keys';
import { useTheme } from '@/theme/ThemeProvider';

/** A round picture with a gold ring. */
function Medal({ art, size, style }: { art: ArtworkKey; size: number; style: object }) {
  const { colors } = useTheme();
  const source = artwork(art);
  return (
    <View style={[styles.medal, { width: size, height: size, borderRadius: size / 2, borderColor: colors.accent, backgroundColor: colors.primarySoft }, style]} accessible={false}>
      {source ? <Image source={source} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : null}
    </View>
  );
}

/** A painted arch with four round pictures around it. */
export function Hero() {
  const { colors } = useTheme();
  const arch = artwork('heroRadhaKrishna');
  return (
    <View style={styles.hero} accessible={false}>
      <View style={[styles.arch, { borderColor: colors.accent, backgroundColor: colors.primarySoft }]}>
        {arch ? <Image source={arch} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} /> : null}
      </View>
      <Medal art="story.radha-kund" size={56} style={{ left: 28, top: 10 }} />
      <Medal art="story.mansi-ganga" size={56} style={{ right: 28, top: 10 }} />
      <Medal art="story.giriraj" size={70} style={{ left: 6, top: 96 }} />
      <Medal art="place.banke-bihari" size={70} style={{ right: 6, top: 96 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 196, alignSelf: 'stretch', alignItems: 'center' },
  arch: { width: 150, height: 186, marginTop: 6, borderTopLeftRadius: 75, borderTopRightRadius: 75, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, borderWidth: 2.5, overflow: 'hidden' },
  medal: { position: 'absolute', borderWidth: 2, overflow: 'hidden' },
});
