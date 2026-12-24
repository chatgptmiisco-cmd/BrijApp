import { cx } from '../../ds/ui.tsx';
import { iconArt } from '../../lib/app-icons.ts';

/** The original icon artwork in the shape a phone draws it (a rounded square). `id` null = the built-in default icon. */
export function IconArt({ id, size, className, alt = '' }: { id: string | null | undefined; size?: number; className?: string; alt?: string }) {
  return (
    <img
      src={iconArt(id)}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      draggable={false}
      style={size ? { width: size, height: size } : undefined}
      className={cx('aspect-square select-none rounded-[22.4%] object-cover', className)}
    />
  );
}
