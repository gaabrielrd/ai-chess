import { DEFAULT_PREFERENCES, isPreferences, type Preferences } from '../model/preferences';
export const PREFERENCES_KEY = 'ai-chess:appearance:v1';
export function readPreferences(): { preferences: Preferences; warning: string | null } {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (raw === null) return { preferences: DEFAULT_PREFERENCES, warning: null };
    const data: unknown = JSON.parse(raw);
    if (
      !data ||
      typeof data !== 'object' ||
      !('version' in data) ||
      data.version !== 1 ||
      !('preferences' in data) ||
      !isPreferences(data.preferences)
    )
      throw new Error('invalid');
    return { preferences: data.preferences, warning: null };
  } catch {
    return {
      preferences: DEFAULT_PREFERENCES,
      warning:
        'Não foi possível ler a personalização. O visual padrão está disponível; os dados salvos foram preservados.',
    };
  }
}
export function savePreferences(preferences: Preferences) {
  if (!isPreferences(preferences)) throw new Error('Personalização inválida.');
  try {
    const previous = localStorage.getItem(PREFERENCES_KEY);
    if (previous !== null && readPreferences().warning) {
      // Keep the original data before an explicit replacement, including unknown versions.
      localStorage.setItem(`${PREFERENCES_KEY}:backup:${crypto.randomUUID()}`, previous);
    }
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ version: 1, preferences }));
  } catch {
    throw new Error('Não foi possível salvar a personalização neste navegador. Tente novamente.');
  }
}
export function watchPreferences(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea === localStorage && (event.key === PREFERENCES_KEY || event.key === null))
      listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
