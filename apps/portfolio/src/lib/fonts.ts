import { Cormorant_Garamond, Fraunces, Lora, Manrope, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google';

export const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600', '700'], style: ['normal', 'italic'], variable: '--font-cormorant', display: 'swap' });
export const fraunces = Fraunces({ subsets: ['latin'], axes: ['opsz', 'SOFT'], style: ['normal', 'italic'], variable: '--font-fraunces', display: 'swap' });
export const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-manrope', display: 'swap' });
export const lora = Lora({ subsets: ['latin'], weight: ['400', '500', '700'], style: ['normal', 'italic'], variable: '--font-lora', display: 'swap' });
export const devaSerif = Noto_Serif_Devanagari({ subsets: ['devanagari', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-deva-serif', display: 'swap' });
export const devaSans = Noto_Sans_Devanagari({ subsets: ['devanagari', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-deva-sans', display: 'swap' });
export const fontVars = [cormorant, fraunces, manrope, lora, devaSerif, devaSans].map((f) => f.variable).join(' ');
