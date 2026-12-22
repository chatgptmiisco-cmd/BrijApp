import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { View } from 'react-native';
import Svg, { Circle, Defs, Line, RadialGradient, Stop } from 'react-native-svg';

const FEATHER = require('../../assets/images/splash-icon.png') as number;
const GOLD = '#E6C885';

/**
 * The Mera Brij mark: the peacock feather on a maroon disc, with a gold ring, a ring of fine ticks and
 * a soft glow. Decorative (hidden from screen readers); the app name is always written beside it.
 */
export function BrijMark({ size = 140 }: { size?: number }) {
  const u = size / 200;
  const disc = 152 * u;
  return (
    <View accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 200 200" style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="markGlow" cx="50%" cy="45%" r="55%">
            <Stop offset="0" stopColor="#FFE9A8" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="100" cy="100" r="99" fill="url(#markGlow)" />
        <Circle cx="100" cy="100" r="96" stroke={GOLD} strokeWidth="2" fill="none" />
        {Array.from({ length: 48 }, (_, i) => (
          <Line
            key={i}
            x1="100"
            y1="12"
            x2="100"
            y2={i % 3 === 0 ? 22 : 18}
            stroke={GOLD}
            strokeWidth={i % 3 === 0 ? 2 : 1.2}
            transform={`rotate(${i * 7.5} 100 100)`}
          />
        ))}
      </Svg>
      <LinearGradient
        colors={['#B03348', '#5E1222']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: disc,
          height: disc,
          borderRadius: disc / 2,
          borderWidth: Math.max(2, 3 * u),
          borderColor: GOLD,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg width={disc} height={disc} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Circle cx="50" cy="50" r="44" stroke={GOLD} strokeWidth="0.8" strokeDasharray="1.2 3.4" strokeLinecap="round" fill="none" />
        </Svg>
        <Image
          source={FEATHER}
          contentFit="contain"
          style={{ width: disc * 0.72, height: disc * 0.72, transform: [{ rotate: '8deg' }] }}
          accessible={false}
        />
      </LinearGradient>
    </View>
  );
}
