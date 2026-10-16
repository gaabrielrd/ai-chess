import { createContext, useContext } from 'react';
export const CustomizationContext = createContext<(() => void) | null>(null);
export function useOpenCustomization() {
  return useContext(CustomizationContext);
}
