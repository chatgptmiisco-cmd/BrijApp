import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import { TownArt } from '@/components/TownArt';
import { type BrijTown } from '@/core/presence/braj-towns';
import { townArt } from '@/core/presence/place-art';
import { townPhoto } from '@/web/artwork';

/** A town's picture: its photograph once one has been delivered, otherwise the generated scene. Fills its parent. */
export function TownPicture({ town }: { town: BrijTown }) {
  const photo = townPhoto(town);
  if (photo) return <Image source={photo} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} />;
  return <TownArt art={townArt(town)} style={StyleSheet.absoluteFill} />;
}
