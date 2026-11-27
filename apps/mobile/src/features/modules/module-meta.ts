import {
  Flower2,
  Footprints,
  Headphones,
  HeartHandshake,
  Stamp,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { type Href } from 'expo-router';
import { type ModuleId } from '@mera-braj/domain';

/** Module entry paths. Typed-route generation lags behind new folders, so the path is asserted here once. */
const entry = (path: string) => path as Href;

/**
 * Presentation metadata for the six modules. `route` is where the module's entry screen lives:
 * Yatra and Parivar are bottom tabs; Shravan, Passport, Sankalp and Seva are reached from Home
 * (and contextually) as stack screens, per the owner's navigation brief.
 */
export interface ModuleMeta {
  readonly id: ModuleId;
  readonly icon: LucideIcon;
  readonly route: Href;
}

export const MODULE_META: Readonly<Record<ModuleId, ModuleMeta>> = {
  yatra: { id: 'yatra', icon: Footprints, route: entry('/yatra') },
  shravan: { id: 'shravan', icon: Headphones, route: entry('/shravan') },
  passport: { id: 'passport', icon: Stamp, route: entry('/passport') },
  sankalp: { id: 'sankalp', icon: Flower2, route: entry('/sankalp') },
  parivar: { id: 'parivar', icon: Users, route: entry('/parivar') },
  seva: { id: 'seva', icon: HeartHandshake, route: entry('/seva') },
};

/** Display order on Home. */
export const HOME_MODULE_ORDER: readonly ModuleId[] = [
  'yatra',
  'shravan',
  'passport',
  'sankalp',
  'parivar',
  'seva',
];
