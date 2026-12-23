import type { GuideTour } from '../guide-types';
import { basicsTour } from './basics.ts';
import { bhajanTour } from './bhajan.ts';
import { bhaktiTour } from './bhakti.ts';
import { exploreTour } from './explore.ts';
import { parivarTour } from './parivar.ts';
import { passportTour } from './passport.ts';
import { sankalpTour } from './sankalp.ts';
import { settingsTour } from './settings.ts';
import { sevaTour } from './seva.ts';
import { shravanTour } from './shravan.ts';
import { yatraTour } from './yatra.ts';

/**
 * Every tour the app ships. To add a module's tour: write `tours/<module>.ts` exporting a `GuideTour`, wrap the controls it points at
 * in `<TourTarget id="...">`, give it an icon in `../tour-icons.ts`, and list it here. Nothing else changes.
 */
export const ALL_TOURS: readonly GuideTour[] = [
  basicsTour,
  yatraTour,
  exploreTour,
  shravanTour,
  passportTour,
  sankalpTour,
  parivarTour,
  sevaTour,
  bhajanTour,
  bhaktiTour,
  settingsTour,
];
