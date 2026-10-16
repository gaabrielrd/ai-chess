import { useState, type KeyboardEvent } from 'react';
import { Button, Card } from '@vitru/styleguide';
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

const names: Record<PieceSymbol, string> = {
  p: 'peão',
  n: 'cavalo',
  b: 'bispo',
  r: 'torre',
  q: 'dama',
  k: 'rei',
};
const glyphs = {
  w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
  b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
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
  const options = legalMoves(position).filter((move) => move.from === selected);

  function choose(square: Square) {
    if (disabled || promotion) return;
    const move = options.find((option) => option.to === square);
    if (move && selected) {
      if (move.promotion) setPromotion({ from: selected, to: square });
      else {
        onMove({ from: selected, to: square });
        setSelected(null);
      }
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
    const target = squares[index + step];
    if (target) {
      setFocus(target);
      document.getElementById(`square-${target}`)?.focus();
    }
  }
  return (
    <div>
      <p id="board-help">
        Selecione a peça e o destino. Use as setas para navegar, Enter para selecionar e Esc para
        cancelar.
      </p>
      <div
        className={styles.board}
        role="group"
        aria-label="Tabuleiro de xadrez"
        aria-describedby="board-help"
      >
        {squares.map((square, index) => {
          const piece = chess.get(square);
          const destination = options.some((move) => move.to === square);
          const dark = ('abcdefgh'.indexOf(square[0]!) + Number(square[1])) % 2 === 1;
          return (
            <button
              key={square}
              id={`square-${square}`}
              type="button"
              className={`${styles.square} ${dark ? styles.dark : styles.light} ${destination ? styles.destination : ''}`}
              tabIndex={square === focus ? 0 : -1}
              aria-pressed={selected === square}
              aria-label={`${square}${piece ? ` ${names[piece.type]} ${piece.color === 'w' ? 'branco' : 'preto'}` : ' vazia'}${destination ? ' destino legal' : ''}`}
              aria-disabled={disabled || !!promotion}
              onFocus={() => setFocus(square)}
              onClick={() => choose(square)}
              onKeyDown={(event) => navigate(event, index)}
            >
              <span aria-hidden="true" className={styles.piece}>
                {piece ? `${glyphs[piece.color][piece.type]}\uFE0E` : ''}
              </span>
              <span aria-hidden="true" className={styles.coordinate}>
                {square}
              </span>
            </button>
          );
        })}
      </div>
      {promotion && (
        <Card title="Escolha a promoção">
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
                {names[piece]}
              </Button>
            ))}
            <Button variant="secondary" onClick={() => setPromotion(null)}>
              Cancelar promoção
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
