import type { Color, PieceSymbol } from '../model/position';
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
export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`${styles.piece} ${color === 'w' ? styles.white : styles.black}`}
    >
      <path d={silhouettes[type]} />
    </svg>
  );
}
