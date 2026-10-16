import type { Color, PieceSymbol } from '../model/position';
import { Piece } from './Piece';
import styles from './CapturedPieces.module.css';

const names: Record<PieceSymbol, string> = {
  p: 'peão',
  n: 'cavalo',
  b: 'bispo',
  r: 'torre',
  q: 'dama',
  k: 'rei',
};
const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

export function CapturedPieces({
  pieces,
  by,
  player,
}: {
  pieces: readonly PieceSymbol[];
  by: Color;
  player: string;
}) {
  const color = by === 'w' ? 'b' : 'w';
  const sorted = [...pieces].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const label = (piece: PieceSymbol) =>
    `${names[piece]} ${color === 'w' ? 'branc' : 'pret'}${piece === 'q' || piece === 'r' ? 'a' : 'o'}`;
  const description = sorted.map(label).join(', ');
  return (
    <ul
      className={styles.captured}
      aria-label={`Peças capturadas por ${player}`}
      title={description || 'Nenhuma peça capturada'}
    >
      {sorted.map((piece, index) => (
        <li key={index} aria-label={label(piece)}>
          <Piece type={piece} color={color} />
        </li>
      ))}
    </ul>
  );
}
