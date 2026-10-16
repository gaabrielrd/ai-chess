import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { PieceAppearanceProvider } from '@/features/chess';
import { CustomizationContext } from '../model/context';
import type { Preferences } from '../model/preferences';
import {
  readPreferences,
  savePreferences,
  watchPreferences,
} from '../services/preferencesRepository';
import { CustomizationDialog } from './CustomizationDialog';
export function CustomizationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(readPreferences);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = state.preferences.site;
    document.documentElement.dataset.board = state.preferences.board;
  }, [state.preferences]);
  useEffect(
    () =>
      watchPreferences(() => {
        const next = readPreferences();
        setState((previous) => (next.warning ? { ...previous, warning: next.warning } : next));
      }),
    [],
  );
  const save = (preferences: Preferences) => {
    savePreferences(preferences);
    setState({ preferences, warning: null });
  };
  return (
    <CustomizationContext.Provider value={() => setOpen(true)}>
      <PieceAppearanceProvider value={state.preferences.pieces}>
        {children}
        {open && (
          <CustomizationDialog
            preferences={state.preferences}
            warning={state.warning}
            save={save}
            close={() => setOpen(false)}
          />
        )}
      </PieceAppearanceProvider>
    </CustomizationContext.Provider>
  );
}
