import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES, isPreferences } from '../model/preferences';
import {
  PREFERENCES_KEY,
  readPreferences,
  savePreferences,
  watchPreferences,
} from '../services/preferencesRepository';
afterEach(() => vi.restoreAllMocks());
describe('preferências locais', () => {
  it('usa o padrão, salva apenas IDs e restaura as escolhas', () => {
    expect(readPreferences()).toEqual({ preferences: DEFAULT_PREFERENCES, warning: null });
    const preferences = { site: 'ocean', board: 'wood', pieces: 'club' } as const;
    savePreferences(preferences);
    expect(readPreferences()).toEqual({ preferences, warning: null });
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toEqual({ version: 1, preferences });
  });
  it.each([
    '{',
    'null',
    '{}',
    '{"version":2}',
    '{"version":1,"preferences":{"site":"unknown","board":"slate","pieces":"classic"}}',
  ])('preserva o registro inválido %s e guarda backup ao substituir explicitamente', (raw) => {
    localStorage.setItem(PREFERENCES_KEY, raw);
    expect(readPreferences().warning).toMatch(/preservados/);
    expect(localStorage.getItem(PREFERENCES_KEY)).toBe(raw);
    savePreferences(DEFAULT_PREFERENCES);
    const backup = Object.keys(localStorage).find((key) =>
      key.startsWith(`${PREFERENCES_KEY}:backup:`),
    );
    expect(localStorage.getItem(backup!)).toBe(raw);
    expect(readPreferences().warning).toBeNull();
  });
  it('informa indisponibilidade de leitura e de gravação sem confirmar sucesso', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(readPreferences().warning).not.toBeNull();
    expect(() => savePreferences(DEFAULT_PREFERENCES)).toThrow(/Não foi possível salvar/);
  });
  it('preserva dados quando nem o backup pode ser salvo', () => {
    localStorage.setItem(PREFERENCES_KEY, 'original inválido');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => savePreferences(DEFAULT_PREFERENCES)).toThrow(/Não foi possível salvar/);
    expect(localStorage.getItem(PREFERENCES_KEY)).toBe('original inválido');
  });
  it('valida o catálogo fechado em todas as dimensões', () => {
    for (const value of [
      null,
      false,
      {},
      { ...DEFAULT_PREFERENCES, site: 'new' },
      { ...DEFAULT_PREFERENCES, board: 'new' },
      { ...DEFAULT_PREFERENCES, pieces: 'new' },
    ])
      expect(isPreferences(value)).toBe(false);
    expect(() => savePreferences({ ...DEFAULT_PREFERENCES, site: 'invalid' } as never)).toThrow(
      'Personalização inválida.',
    );
  });
  it('acompanha somente alterações locais relevantes e remove assinatura', () => {
    const next = vi.fn();
    const stop = watchPreferences(next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', storageArea: localStorage }));
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_KEY, storageArea: sessionStorage }),
    );
    expect(next).not.toHaveBeenCalled();
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_KEY, storageArea: localStorage }),
    );
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    expect(next).toHaveBeenCalledTimes(2);
    stop();
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_KEY, storageArea: localStorage }),
    );
    expect(next).toHaveBeenCalledTimes(2);
  });
});
