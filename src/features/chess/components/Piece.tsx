import type { Color, PieceSymbol } from '../model/position';
import { usePieceSet } from '../model/pieceAppearance';
import styles from './Piece.module.css';

// Local vector silhouettes: stable rendering across operating systems and fonts.
const silhouettes: Record<PieceSymbol, string> = {
  p: 'M19 18a6 6 0 1 1 10 0c0 3-2 4-3 5l3 9h3v4H16v-4h3l3-9c-1-1-3-2-3-5ZM13 38h22v4H13Z',
  r: 'M14 7h5v5h3V7h4v5h3V7h5v12l-4 3 1 12H17l1-12-4-3ZM14 35h20v4H14ZM11 40h26v3H11Z',
  b: 'M24 5c-5 6-10 9-10 15 0 4 4 6 7 7l-4 8h14l-4-8c3-1 7-3 7-7 0-6-5-9-10-15ZM14 36h20v4H14ZM11 41h26v3H11Z M25 12l-5 8',
  n: 'M16 34c-1-7 4-12 9-16l-6 2-5 6-5-3 4-12 9-3 5-4 2 6c9 4 10 16 6 24ZM13 35h23v4H13ZM10 40h29v3H10Z M20 14h1',
  q: 'M12 18l5 5 7-12 7 12 5-5-5 16H17ZM14 35h20v4H14ZM11 40h26v3H11Z M9 15a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M21 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M33 15a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  k: 'M22 3h4v5h5v4h-5v6h-4v-6h-5V8h5ZM16 19c-8-8-10 9 2 10l-2 6h16l-2-6c12-1 10-18 2-10-4-4-12-4-16 0ZM14 36h20v4H14ZM11 41h26v3H11Z',
};
// Original local vector sets. No remote assets or third-party licenses.
const geometric: Record<PieceSymbol, string> = {
  p: 'M24 8a6 6 0 1 1 0 12 6 6 0 0 1 0-12ZM21 23h6l5 12H16ZM13 38h22v4H13Z',
  r: 'M13 7h6v6h3V7h4v6h3V7h6v14l-5 4 2 10H16l2-10-5-4ZM12 38h24v4H12Z',
  n: 'M15 35V24l10-8-8 2-6 7-4-4 8-12h9l6-5v9l6 9v13ZM12 38h27v4H12Z M21 13h2',
  b: 'M24 5 35 20 24 29 13 20ZM23 13v9M20 29h8l4 6H16ZM12 38h24v4H12Z',
  q: 'M10 13 18 21 24 8 30 21 38 13 32 35H16ZM12 38h24v4H12Z',
  k: 'M22 4h4v6h6v4h-6v7h-4v-7h-6v-4h6ZM15 24h18l-4 6 3 5H16l3-5ZM12 38h24v4H12Z',
};
const club: Record<PieceSymbol, string> = {
  p: 'M18 13a6 6 0 1 1 12 0c0 4-3 6-4 7 0 6 2 10 5 14H17c3-4 5-8 5-14-1-1-4-3-4-7ZM15 35h18v3H15ZM12 39h24v4H12Z',
  r: 'M12 6h6v6h4V6h4v6h4V6h6v13H12ZM16 21h16l-3 5 2 8H17l2-8ZM14 35h20v3H14ZM11 39h26v4H11Z',
  n: 'M13 34c-1-6 2-10 9-16l-7 3-4 5-5-4 8-13 8-1 7-4 1 7c8 6 8 15 5 23ZM13 35h23v3H13ZM10 39h29v4H10Z M19 13h2 M28 17c-1 6-5 8-7 12',
  b: 'M24 4c-2 6-11 10-11 17 0 5 5 7 9 8l-5 5h14l-5-5c4-1 9-3 9-8 0-7-9-11-11-17ZM28 14l-7 9M14 35h20v3H14ZM11 39h26v4H11Z',
  q: 'M10 15a2 2 0 1 1 4 0l4 9 6-13 6 13 4-9a2 2 0 1 1 4 0l-6 19H16ZM22 7a2 2 0 1 1 4 0 2 2 0 1 1-4 0M14 35h20v3H14ZM11 39h26v4H11Z',
  k: 'M22 3h4v5h5v4h-5v6h-4v-6h-5V8h5ZM24 22c-8-12-18-2-10 5l6 7h8l6-7c8-7-2-17-10-5ZM14 35h20v3H14ZM11 39h26v4H11Z',
};
const sets = { classic: silhouettes, geometric, club };
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const set = usePieceSet();
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      data-piece-set={set}
      className={`${styles.piece} ${color === 'w' ? styles.white : styles.black}`}
    >
      <path d={sets[set][type]} />
    </svg>
  );
}
