import { PHOTOS } from '@/lib/photos.generated';

/**
 * A responsive photograph or painting. AVIF first, WebP fallback, widths up to the original (never upscaled),
 * intrinsic width/height so nothing shifts, and a dominant-colour background while it loads.
 * Renders an <img> that fills its positioned parent unless `className` says otherwise.
 */
export function Photo({ id, sizes, mobile, mobileSizes, className = '', priority = false, alt, locale = 'en', focal, style, ...rest }: {
  id: string; sizes: string; mobile?: string; mobileSizes?: string; className?: string; priority?: boolean; alt?: string; locale?: 'en' | 'hi'; focal?: string;
  style?: React.CSSProperties; 'data-drift'?: boolean; 'data-parallax'?: string; 'data-mask-inner'?: boolean;
}) {
  const p = PHOTOS[id];
  if (!p) throw new Error(`Unknown photo: ${id}`);
  const set = (ext: string) => p.widths.filter((w) => ext === 'avif' || w <= 2400).map((w) => `/photos/${id}-${w}.${ext} ${w}w`).join(', ');
  const mid = p.widths.find((w) => w >= 1200) ?? p.widths.at(-1)!;
  return (
    <picture className="contents">
      {mobile ? <MobileSources id={mobile} sizes={mobileSizes ?? sizes} /> : null}
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/photos/${id}-${mid}.webp`} width={p.w} height={p.h}
        alt={alt ?? (locale === 'hi' ? p.altHi : p.alt)}
        loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding={priority ? 'sync' : 'async'}
        className={className} style={{ objectPosition: focal ?? p.focal, backgroundColor: p.bg, ...style }} {...rest}
      />
    </picture>
  );
}

/** Art direction: a differently cropped image for narrow screens (a portrait crop, so a phone is not shown a tiny slice of a wide photo). */
function MobileSources({ id, sizes }: { id: string; sizes: string }) {
  const p = PHOTOS[id];
  const set = (ext: string) => p.widths.filter((w) => ext === 'avif' || w <= 2400).map((w) => `/photos/${id}-${w}.${ext} ${w}w`).join(', ');
  return (
    <>
      <source media="(max-width: 899px)" type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source media="(max-width: 899px)" type="image/webp" srcSet={set('webp')} sizes={sizes} />
    </>
  );
}
