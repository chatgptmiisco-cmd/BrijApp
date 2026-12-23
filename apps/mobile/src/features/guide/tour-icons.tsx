import { createElement } from 'react';
import { Compass, Flower2, Footprints, Headphones, HeartHandshake, Library, Mic, Settings, Stamp, Users, type LucideIcon } from 'lucide-react-native';

/** Icon of each tour (kept apart from the tour data so the data stays plain and testable). */
const ICONS: Readonly<Record<string, LucideIcon>> = {
  basics: Compass,
  bhajan: Mic,
  bhakti: Library,
  explore: Compass,
  parivar: Users,
  passport: Stamp,
  sankalp: Flower2,
  settings: Settings,
  seva: HeartHandshake,
  shravan: Headphones,
  yatra: Footprints,
};

export function tourIcon(tourId: string): LucideIcon {
  return ICONS[tourId] ?? Compass;
}

/** The tour's icon, drawn at a size and colour. */
export function TourIcon({ id, size, color }: { id: string; size: number; color: string }) {
  return createElement(tourIcon(id), { size, color });
}
