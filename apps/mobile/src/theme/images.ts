import { type ImageSource } from 'expo-image';

/**
 * Bundled artwork. The Radha-Krishna miniature is OWNER-SUPPLIED with an unknown licence: it is a
 * development placeholder and must be cleared or replaced before any public build
 * (docs/CONTENT_ASSET_REGISTER.md). It is decorative everywhere it is used.
 */
export const HERO_IMAGE: ImageSource = require('../../assets/images/braj/hero-radha-krishna-miniature.jpg');

/**
 * Hero artwork for the Home screen. The owner has directed that the Radha-Krishna miniature be used
 * (and accepts responsibility for its rights; see docs/CONTENT_ASSET_REGISTER.md). Set this to `null`
 * to fall back to the original vector Braj scene (components/art/svg.ts) at any time. Home keeps the
 * text readable over the artwork.
 */
export const APPROVED_HERO_ARTWORK: ImageSource | null = HERO_IMAGE;
