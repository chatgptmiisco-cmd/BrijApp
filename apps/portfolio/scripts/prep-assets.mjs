// Copies the approved artwork from the app's asset folder and prepares the real device screenshots.
// Reads from ../mobile/assets (read-only); writes only into ./public.
import sharp from 'sharp';
import { copyFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const A = '../mobile/assets/illustrations';
const OUT = 'public/img';
mkdirSync(OUT, { recursive: true });
const copy = [
  ['banners/radha-krishna-hero.webp', 'hero.webp'],
  ['banners/onboarding-brij-landscape.webp', 'landscape.webp'],
  ['banners/explore-header.webp', 'explore.webp'],
  ['banners/featured-route-govardhan.webp', 'govardhan.webp'],
  ['banners/yatra-parikrama.webp', 'yatra.webp'],
  ['banners/shravan.webp', 'shravan.webp'],
  ['banners/passport.webp', 'passport.webp'],
  ['banners/parivar.webp', 'parivar.webp'],
  ['stories/giriraj.webp', 'story-giriraj.webp'],
  ['stories/mansi-ganga.webp', 'story-mansi-ganga.webp'],
  ['stories/radha-kund.webp', 'story-radha-kund.webp'],
  ['places/photo-banke-bihari.webp', 'place-banke-bihari.webp'],
  ['places/photo-kusum-sarovar.webp', 'place-kusum-sarovar.webp'],
  ['stamps/banke-bihari.webp', 'stamp-banke-bihari.webp'],
  ['stamps/daan-ghati.webp', 'stamp-daan-ghati.webp'],
  ['stamps/krishna-janmabhoomi.webp', 'stamp-janmabhoomi.webp'],
  ['stamps/mansi-ganga.webp', 'stamp-mansi-ganga.webp'],
  ['decorative/brij-silhouette.webp', 'silhouette.webp'],
  ['decorative/greeting-skyline.webp', 'skyline.webp'],
  ['decorative/lotus-divider.webp', 'lotus-divider.webp'],
  ['decorative/floral-border.webp', 'floral.webp'],
  ['icons/peacock-feather.webp', 'feather.webp'],
  ['icons/lotus-pink.webp', 'lotus-pink.webp'],
  ['icons/mala.webp', 'mala.webp'],
  ['icons/flute.webp', 'flute.webp'],
  ['icons/temple-arch.webp', 'temple-arch.webp'],
  ['icons/tulsi.webp', 'tulsi.webp'],
  ['tiles/blend/journey.webp', 'tile-journey.webp'],
  ['tiles/blend/sankalp.webp', 'tile-sankalp.webp'],
  ['tiles/blend/shravan.webp', 'tile-shravan.webp'],
  ['tiles/blend/passport.webp', 'tile-passport.webp'],
  ['tiles/blend/parivar.webp', 'tile-parivar.webp'],
  ['tiles/blend/seva.webp', 'tile-seva.webp'],
  ['tiles/seva.webp', 'seva-cow.webp'],
];
for (const [from, to] of copy) copyFileSync(join(A, from), join(OUT, to));
copyFileSync('../mobile/assets/images/icon.png', join(OUT, 'app-icon.png'));
console.log('copied', copy.length + 1);

// Real Home screenshots taken on the owner's phone (status bar removed). Source path is passed in, not stored in the site.
const SRC = process.argv[2];
if (SRC) {
  mkdirSync('public/screens', { recursive: true });
  for (const [file, out] of [['6.jpg', 'home-1.webp']]) {
    await sharp(join(SRC, file)).extract({ left: 0, top: 104, width: 1080, height: 2296 }).resize({ width: 780 }).webp({ quality: 84 }).toFile(join('public/screens', out));
  }
  console.log('screens ready');
}

// Social preview image (1200 x 630) cut from the hero painting.
await sharp('public/img/hero.webp').resize(1200, 630, { fit: 'cover', position: 'right' }).jpeg({ quality: 82 }).toFile('public/og.jpg');
