import { createContext, useContext } from 'react';
export type PieceSet = 'classic' | 'geometric' | 'club';
export const PieceAppearanceContext = createContext<PieceSet>('classic');
export const PieceAppearanceProvider = PieceAppearanceContext.Provider;
export function usePieceSet() {
  return useContext(PieceAppearanceContext);
}
