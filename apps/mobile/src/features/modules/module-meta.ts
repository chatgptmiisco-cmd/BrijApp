import {
  Flower2,
  Footprints,
  Headphones,
  HeartHandshake,
  Stamp,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { type ModuleId } from '@mera-braj/domain';

/**
 * Presentation metadata for the six modules. `route` is where the module's entry screen lives:
 * Yatra and Parivar are bottom tabs; Shravan, Passport, Sankalp and Seva are reached from Home
 * (and contextually) as stack screens, per the owner's navigation brief.
 */
export interface ModuleMeta {
  readonly id: ModuleId;
  readonly icon: LucideIcon;
  readonly route: '/yatra' | '/shravan' | '/passport' | '/sankalp' | '/parivar' | '/seva';
}

export const MODULE_META: Readonly<Record<ModuleId, ModuleMeta>> = {
  yatra: { id: 'yatra', icon: Footprints, route: '/yatra' },
  shravan: { id: 'shravan', icon: Headphones, route: '/shravan' },
  passport: { id: 'passport', icon: Stamp, route: '/passport' },
  sankalp: { id: 'sankalp', icon: Flower2, route: '/sankalp' },
  parivar: { id: 'parivar', icon: Users, route: '/parivar' },
  seva: { id: 'seva', icon: HeartHandshake, route: '/seva' },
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
