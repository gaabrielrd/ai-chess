import { useState, type KeyboardEvent } from 'react';
import { Button, Dialog } from '@/shared/ui';
import {
  legalMoves,
  replay,
  type Color,
  type PieceSymbol,
  type Ply,
  type Position,
  type Square,
} from '../model/position';
import styles from './ChessBoard.module.css';
import { Piece } from './Piece';
import { usePieceDrag } from './usePieceDrag';

const names: Record<PieceSymbol, string> = {
  p: 'peão',
  n: 'cavalo',
  b: 'bispo',
  r: 'torre',
  q: 'dama',
  k: 'rei',
};

interface Props {
  position: Position;
  human: Color;
  disabled: boolean;
  onMove: (move: Ply) => void;
}
export function ChessBoard({ position, human, disabled, onMove }: Props) {
  const [selected, setSelected] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<Ply | null>(null);
  const [focus, setFocus] = useState<Square>(human === 'w' ? 'a1' : 'h8');
  const { chess } = replay(position);
  const files = human === 'w' ? 'abcdefgh' : 'hgfedcba';
  const ranks = human === 'w' ? '87654321' : '12345678';
  const squares = [...ranks].flatMap((rank) =>
    [...files].map((file) => `${file}${rank}` as Square),
  );
  const lastMove = position.moves.at(-1);
  const inCheck = chess.isCheck();
  const moves = legalMoves(position);
  const drag = usePieceDrag(
    JSON.stringify([position.initialFen, position.moves]),
    disabled || !!promotion,
    human,
    attemptMove,
  );
  const origin = drag.drag?.from ?? selected;
  const options = moves.filter((move) => move.from === origin);
  const draggedPiece = drag.drag ? chess.get(drag.drag.from) : undefined;

  function attemptMove(from: Square, to: Square) {
    if (disabled || promotion || chess.turn() !== human || chess.get(from)?.color !== human) return;
    const move = moves.find((option) => option.from === from && option.to === to);
    if (!move) return;
    if (move.promotion) {
      setSelected(from);
      setPromotion({ from, to });
    } else {
      onMove({ from, to });
      setSelected(null);
    }
  }

  function choose(square: Square) {
    if (disabled || promotion) return;
    const move = options.find((option) => option.to === square);
    if (move && selected) {
      attemptMove(selected, square);
    } else setSelected(chess.get(square)?.color === human ? square : null);
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -8,
      ArrowDown: 8,
    };
    if (event.key === 'Escape') {
      setSelected(null);
      return;
    }
    const step = delta[event.key];
    if (step === undefined) return;
    event.preventDefault();
    if (
      (event.key === 'ArrowLeft' && index % 8 === 0) ||
      (event.key === 'ArrowRight' && index % 8 === 7)
    )
      return;
    const target = squares[index + step];
    if (target) {
      setFocus(target);
      document.getElementById(`square-${target}`)?.focus();
    }
  }
  return (
    <div className={styles.frame}>
      <p id="board-help" className={styles.instructions}>
        Arraste a peça até um destino legal ou selecione a peça e o destino. Use as setas para
        navegar, Enter para selecionar e Esc para cancelar.
      </p>
      <div
        className={styles.board}
        data-dragging={!!drag.drag}
        role="group"
        aria-label="Tabuleiro de xadrez"
        aria-describedby="board-help"
        onPointerDown={(event) => {
          const square = (event.target as HTMLElement).closest<HTMLButtonElement>(
            'button[data-square]',
          )?.dataset.square as Square | undefined;
          if (square)
            drag.start(event, square, chess.get(square)?.color === human && chess.turn() === human);
        }}
        onPointerMove={drag.move}
        onPointerUp={drag.end}
        onPointerCancel={drag.cancel}
        onLostPointerCapture={drag.cancel}
        onClickCapture={(event) => {
          if (event.detail > 0 && drag.consumeClick()) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
      >
        {squares.map((square, index) => {
          const piece = chess.get(square);
          const destination = options.some((move) => move.to === square);
          const dark = ('abcdefgh'.indexOf(square[0]!) + Number(square[1])) % 2 === 1;
          return (
            <button
              key={square}
              id={`square-${square}`}
              data-square={square}
              type="button"
              className={`${styles.square} ${dark ? styles.dark : styles.light} ${destination ? styles.destination : ''} ${lastMove && (lastMove.from === square || lastMove.to === square) ? styles.lastMove : ''} ${inCheck && piece?.type === 'k' && piece.color === chess.turn() ? styles.check : ''}`}
              tabIndex={square === focus ? 0 : -1}
              aria-pressed={origin === square}
              aria-label={`${square}${piece ? ` ${names[piece.type]} ${piece.color === 'w' ? 'branco' : 'preto'}` : ' vazia'}${destination ? ' destino legal' : ''}`}
              aria-disabled={disabled || !!promotion}
              onFocus={() => setFocus(square)}
              onClick={() => choose(square)}
              onKeyDown={(event) => navigate(event, index)}
            >
              {piece && (
                <span
                  className={`${styles.piece} ${drag.drag?.from === square ? styles.dragOrigin : ''}`}
                >
                  <Piece type={piece.type} color={piece.color} />
                </span>
              )}
              {destination && <span aria-hidden="true" className={styles.destinationDot} />}
            </button>
          );
        })}
      </div>
      {drag.drag && draggedPiece && (
        <span
          aria-hidden="true"
          className={styles.dragPiece}
          style={{
            left: drag.drag.x,
            top: drag.drag.y,
            width: drag.drag.size,
            height: drag.drag.size,
          }}
        >
          <Piece type={draggedPiece.type} color={draggedPiece.color} />
        </span>
      )}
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
      <Dialog open={!!promotion} title="Escolha a promoção" onClose={() => setPromotion(null)}>
        {promotion && (
          <div className={styles.promotions}>
            {(['q', 'r', 'b', 'n'] as const).map((piece) => (
              <Button
                key={piece}
                disabled={disabled}
                variant="secondary"
                onClick={() => {
                  onMove({ ...promotion, promotion: piece });
                  setPromotion(null);
                  setSelected(null);
                }}
              >
                <span className={styles.promotionPiece}>
                  <Piece type={piece} color={human} />
                </span>
                {names[piece]}
              </Button>
            ))}
            <Button variant="secondary" onClick={() => setPromotion(null)}>
              Cancelar promoção
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
