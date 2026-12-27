import { useRouter } from 'expo-router';
import { forwardRef } from 'react';
import { WebPressable, type WebPressableProps } from './WebPressable';

interface ClickLike {
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  button?: number;
  preventDefault?: () => void;
}

/**
 * A real anchor (`<a href>`) that navigates inside the app. A plain click is handled by the router with no
 * page reload; a modified click (ctrl/cmd/shift, or middle button) is left to the browser so "open in a new
 * tab" works and the destination shows in the status bar.
 */
export const WebLink = forwardRef<never, WebPressableProps & { href: string }>(function WebLink({ href, onPress, ...rest }, ref) {
  const router = useRouter();
  return (
    <WebPressable
      {...rest}
      ref={ref}
      accessibilityRole="link"
      {...({ href } as object)}
      onPress={(e) => {
        const ev = e as unknown as ClickLike;
        if (ev?.ctrlKey || ev?.metaKey || ev?.shiftKey || (ev?.button ?? 0) !== 0) return;
        ev?.preventDefault?.();
        onPress?.(e);
        router.navigate(href as never);
      }}
    />
  );
});
