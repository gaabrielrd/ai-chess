import { createContext, useContext } from 'react';
import { INITIAL_CAPABILITIES } from './aiConfiguration';
export const AiCatalogContext = createContext({
  configurations: INITIAL_CAPABILITIES,
  ready: true,
  reload: async () => {},
});
export function useAiCatalog() {
  return useContext(AiCatalogContext);
}
