import { type ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Web wrapper for the closed Bhakti Sangrah screens: the phone screens unchanged, held in a centred column
 * (so the gallery grid, detail and player do not stretch edge to edge). It adds no logic.
 */
export function BhaktiWebFrame({ children, maxWidth = 1040 }: { children: ReactNode; maxWidth?: number }) {
  return (
    <View style={{ flex: 1, width: '100%', maxWidth, alignSelf: 'center' }}>{children}</View>
  );
}
