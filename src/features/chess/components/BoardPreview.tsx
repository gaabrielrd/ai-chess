import { replay, type Color, type Position } from '../model/position';
import { Piece } from './Piece';
import styles from './BoardPreview.module.css';

export function BoardPreview({
  position,
  human,
  showHighlights = false,
}: {
  position: Position;
  human: Color;
  showHighlights?: boolean;
}) {
  const { chess } = replay(position);
  const squares = chess.board().flat();
  if (human === 'b') squares.reverse();
  const files = human === 'w' ? 'abcdefgh' : 'hgfedcba';
  const ranks = human === 'w' ? '87654321' : '12345678';
  const names = { p: 'peão', r: 'torre', n: 'cavalo', b: 'bispo', q: 'dama', k: 'rei' };
  return (
    <>
      <div className={styles.frame}>
        <div
          className={styles.board}
          role="img"
          aria-label={`Posição do tabuleiro, ${human === 'w' ? 'brancas' : 'pretas'} embaixo. ${squares
            .filter((piece) => piece !== null)
            .map(
              (piece) =>
                `${piece.square}: ${names[piece.type]} ${piece.color === 'w' ? 'branco' : 'preto'}`,
            )
            .join('; ')}`}
        >
          {squares.map((piece, index) => {
            const square = `${files[index % 8]}${ranks[Math.floor(index / 8)]}`;
            return (
              <span
                key={square}
                data-square={square}
                className={`${styles.square} ${(Math.floor(index / 8) + (index % 8)) % 2 ? styles.dark : styles.light} ${showHighlights && square === 'e4' ? styles.selected : ''} ${showHighlights && ['d2', 'd3'].includes(square) ? styles.lastMove : ''} ${showHighlights && square === 'e8' ? styles.check : ''}`}
              >
                {piece && <Piece type={piece.type} color={piece.color} />}
              </span>
            );
          })}
        </div>
        <div className={styles.ranks} aria-hidden="true">
          {[...ranks].map((rank) => (
            <span key={rank}>{rank}</span>
          ))}
        </div>
        <div className={styles.files} aria-hidden="true">
          {[...files].map((file) => (
            <span key={file}>{file}</span>
          ))}
        </div>
      </div>
      <small>
        {chess.turn() === 'w' ? 'Brancas' : 'Pretas'} jogam · {position.moves.length} lances
      </small>
    </>
  );
}
