import { useEffect, useState, type KeyboardEvent } from 'react';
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
import { projectPremoves, premoveDestinations, type Premove } from '../model/premove';
import styles from './ChessBoard.module.css';
import { Piece } from './Piece';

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
  premoves?: {
    items: readonly Premove[];
    enqueue: (move: Premove) => void;
    clear: () => void;
  };
}
export function ChessBoard({ position, human, disabled, onMove, premoves }: Props) {
  const interactionKey = JSON.stringify([
    position.initialFen,
    position.moves.map(({ from, to, promotion }) => [from, to, promotion]),
  ]);
  const [selection, updateSelection] = useState<{ key: string; value: Square | null } | null>(null);
  const [promotionState, updatePromotion] = useState<{
    key: string;
    value: (Ply & { pieceId?: string }) | null;
  } | null>(null);
  const selected = selection?.key === interactionKey ? selection.value : null;
  const promotion = promotionState?.key === interactionKey ? promotionState.value : null;
  const setSelected = (value: Square | null) => updateSelection({ key: interactionKey, value });
  const setPromotion = (value: (Ply & { pieceId?: string }) | null) =>
    updatePromotion({ key: interactionKey, value });
  const [focus, setFocus] = useState<Square>(human === 'w' ? 'a1' : 'h8');
  const { chess } = replay(position);
  const planning = !!premoves && (chess.turn() !== human || premoves.items.length > 0);
  const projected = projectPremoves(position, planning ? premoves?.items : []);
  useEffect(() => {
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        updateSelection(null);
        updatePromotion(null);
      }
    };
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, []);
  const files = human === 'w' ? 'abcdefgh' : 'hgfedcba';
  const ranks = human === 'w' ? '87654321' : '12345678';
  const squares = [...ranks].flatMap((rank) =>
    [...files].map((file) => `${file}${rank}` as Square),
  );
  const lastMove = position.moves.at(-1);
  const inCheck = chess.isCheck();
  const source = selected ? projected.get(selected) : undefined;
  const options: Ply[] = planning
    ? selected && source?.color === human
      ? premoveDestinations(selected, source).map((to) => ({
          from: selected,
          to,
          ...(source.type === 'p' && to[1] === (human === 'w' ? '8' : '1')
            ? { promotion: 'q' as const }
            : {}),
        }))
      : []
    : legalMoves(position).filter((move) => move.from === selected);
  function dispatch(move: Ply & { pieceId?: string }) {
    if (move.pieceId && premoves) premoves.enqueue({ ...move, pieceId: move.pieceId });
    else onMove(move);
    setSelected(null);
  }

  function choose(square: Square) {
    if (disabled || promotion) return;
    const move = options.find((option) => option.to === square);
    if (move && selected) {
      if (move.promotion)
        setPromotion({ from: selected, to: square, ...(planning ? { pieceId: source!.id } : {}) });
      else {
        dispatch({ from: selected, to: square, ...(planning ? { pieceId: source!.id } : {}) });
        setSelected(null);
      }
    } else setSelected(projected.get(square)?.color === human ? square : null);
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
        Selecione a peça e o destino. Use as setas para navegar, Enter para selecionar e Esc para
        cancelar. Durante a vez do adversário, selecione pré-movimentos; Esc limpa toda a fila.
      </p>
      <div
        className={styles.board}
        role="group"
        aria-label="Tabuleiro de xadrez"
        aria-describedby="board-help"
      >
        {squares.map((square, index) => {
          const piece = projected.get(square);
          const realPiece = chess.get(square);
          const queued =
            premoves?.items.flatMap((move, index) => (move.to === square ? [index + 1] : [])) ?? [];
          const destination = options.some((move) => move.to === square);
          const dark = ('abcdefgh'.indexOf(square[0]!) + Number(square[1])) % 2 === 1;
          return (
            <button
              key={square}
              id={`square-${square}`}
              type="button"
              className={`${styles.square} ${dark ? styles.dark : styles.light} ${destination ? styles.destination : ''} ${lastMove && (lastMove.from === square || lastMove.to === square) ? styles.lastMove : ''} ${inCheck && realPiece?.type === 'k' && realPiece.color === chess.turn() ? styles.check : ''}`}
              tabIndex={square === focus ? 0 : -1}
              aria-pressed={selected === square}
              aria-label={`${square}${piece ? ` ${names[piece.type]} ${piece.color === 'w' ? 'branco' : 'preto'}` : ' vazia'}${destination ? (planning ? ' destino de pré-movimento' : ' destino legal') : ''}${queued.length ? ` pré-movimentos ${queued.join(', ')}` : ''}`}
              aria-disabled={disabled || !!promotion}
              onFocus={() => setFocus(square)}
              onClick={() => choose(square)}
              onKeyDown={(event) => navigate(event, index)}
            >
              {piece && (
                <span className={styles.piece}>
                  <Piece type={piece.type} color={piece.color} />
                </span>
              )}
              {queued.length > 0 && (
                <span className={styles.queued} aria-hidden="true">
                  {queued.join(',')}
                </span>
              )}
              {destination && <span aria-hidden="true" className={styles.destinationDot} />}
            </button>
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
      <Dialog open={!!promotion} title="Escolha a promoção" onClose={() => setPromotion(null)}>
        {promotion && (
          <div className={styles.promotions}>
            {(['q', 'r', 'b', 'n'] as const).map((piece) => (
              <Button
                key={piece}
                disabled={disabled}
                variant="secondary"
                onClick={() => {
                  dispatch({ ...promotion, promotion: piece });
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
