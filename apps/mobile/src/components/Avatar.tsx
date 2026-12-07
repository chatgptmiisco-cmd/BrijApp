import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';

const FEATHER = require('../../assets/images/splash-icon.png') as number;
const GOLD = '#E6C885';

/** Four warm "Braj sky" palettes; one is picked from the person's id so each profile looks its own. */
const SKIES: readonly (readonly [string, string, string])[] = [
  ['#5E1222', '#B03348', '#F2A3B3'], // dusk rose
  ['#3B1B54', '#8A3F7A', '#F5B88A'], // twilight and saffron
  ['#0F4C4A', '#2E8B7B', '#F3D58B'], // peacock teal and gold
  ['#7A2E12', '#D9772B', '#FBE3A0'], // marigold sunrise
];

function skyFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SKIES[h % SKIES.length] ?? SKIES[0]!;
}

/**
 * A person's picture: their own photo when they added one, otherwise a painted default (a sunrise
 * sky over a lotus with the peacock feather), never a stock photo of a stranger.
 */
export function Avatar({ size, uri, seed }: { size: number; uri?: string | null; seed: string }) {
  const [top, mid, glow] = skyFor(seed);
  const photo = uri ? (
    <Image source={{ uri }} contentFit="cover" style={{ width: size, height: size }} accessible={false} />
  ) : null;
  return (
    <View
      accessible={false}
      style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: top }}
    >
      {photo ?? (
        <>
          <LinearGradient colors={[top, mid, glow]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={{ width: size, height: size }} />
          <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
            <Defs>
              <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFF3D2" stopOpacity="0.95" />
                <Stop offset="1" stopColor="#FFF3D2" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="50" cy="58" r="40" fill="url(#sun)" />
            <Circle cx="22" cy="24" r="1.4" fill="#FFF3D2" />
            <Circle cx="80" cy="20" r="1.1" fill="#FFF3D2" />
            <Circle cx="68" cy="34" r="0.9" fill="#FFF3D2" />
            <Ellipse cx="50" cy="106" rx="62" ry="26" fill={top} opacity="0.55" />
            {[-62, -32, 0, 32, 62].map((r) => (
              <Path
                key={r}
                d="M0 0C-7-7-7-17 0-26C7-17 7-7 0 0z"
                transform={`translate(50 92) rotate(${r}) scale(${r === 0 ? 1.15 : 1})`}
                fill={r === 0 ? '#F7C0CB' : '#F2A3B3'}
                stroke={GOLD}
                strokeWidth="0.8"
              />
            ))}
          </Svg>
          <View style={{ position: 'absolute', left: size * 0.2, top: size * 0.06, width: size * 0.6, height: size * 0.6, transform: [{ rotate: '8deg' }] }}>
            <Image source={FEATHER} contentFit="contain" style={{ width: '100%', height: '100%' }} accessible={false} />
          </View>
        </>
      )}
    </View>
  );
}
