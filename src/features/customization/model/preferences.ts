import type { PieceSet } from '@/features/chess';
export const SITE_THEMES = [
  { id: 'dark', name: 'Grafite' },
  { id: 'ocean', name: 'Oceano' },
  { id: 'plum', name: 'Ameixa' },
] as const;
export const BOARD_THEMES = [
  { id: 'slate', name: 'Ardósia' },
  { id: 'wood', name: 'Madeira' },
  { id: 'forest', name: 'Floresta' },
  { id: 'sand', name: 'Areia' },
] as const;
export const PIECE_SETS: readonly { id: PieceSet; name: string }[] = [
  { id: 'classic', name: 'Original' },
  { id: 'geometric', name: 'Geométrico' },
  { id: 'club', name: 'Clube' },
];
export interface Preferences {
  site: (typeof SITE_THEMES)[number]['id'];
  board: (typeof BOARD_THEMES)[number]['id'];
  pieces: PieceSet;
}
export const DEFAULT_PREFERENCES: Preferences = { site: 'dark', board: 'slate', pieces: 'classic' };
export function isPreferences(value: unknown): value is Preferences {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return (
    SITE_THEMES.some(({ id }) => id === data.site) &&
    BOARD_THEMES.some(({ id }) => id === data.board) &&
    PIECE_SETS.some(({ id }) => id === data.pieces)
  );
}
