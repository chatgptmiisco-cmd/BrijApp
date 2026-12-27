import { createContext, useContext } from 'react';

/**
 * True when the first-run and sign-in screens are shown inside the web split layout (art on the left, the form on the
 * right). Native and phone-width browsers never set it, so those screens keep their own banner and hero.
 */
export const GateSplitContext = createContext(false);

export function useGateSplit(): boolean {
  return useContext(GateSplitContext);
}
