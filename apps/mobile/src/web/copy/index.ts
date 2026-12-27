import { i18n } from '@/i18n';
import { atlasCopy } from './atlas';
import { bhajanCopy } from './bhajan';
import { bhaktiCopy } from './bhakti';
import { exploreCopy } from './explore';
import { journeysCopy } from './journeys';
import { parivarCopy } from './parivar';
import { passportCopy } from './passport';
import { profileCopy } from './profile';
import { sankalpCopy } from './sankalp';
import { settingsCopy } from './settings';
import { sevaCopy } from './seva';
import { shravanCopy } from './shravan';
import { type WebCopyBundle } from './types';

const ALL: readonly WebCopyBundle[] = [exploreCopy, profileCopy, settingsCopy, shravanCopy, journeysCopy, passportCopy, sankalpCopy, parivarCopy, sevaCopy, atlasCopy, bhajanCopy, bhaktiCopy];

/** Adds the per-module browser strings (web build only; native resources never see them). */
export function applyModuleCopy(): void {
  for (const bundle of ALL) {
    for (const lng of ['en', 'hi', 'gu', 'hinglish'] as const) i18n.addResourceBundle(lng, 'translation', bundle[lng], true, true);
  }
}

