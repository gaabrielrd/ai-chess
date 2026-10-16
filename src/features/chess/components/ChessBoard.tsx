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
  const moves = legalMoves(position);
  const drag = usePieceDrag(
    JSON.stringify([interactionKey, premoves?.items]),
    disabled || !!promotion,
    human,
    attemptMove,
  );
  const origin = drag.drag?.from ?? selected;
  function candidates(from: Square | null): Ply[] {
    if (!from) return [];
    const source = projected.get(from);
    if (planning)
      return source?.color === human
        ? premoveDestinations(from, source).map((to) => ({
            from,
            to,
            ...(source.type === 'p' && to[1] === (human === 'w' ? '8' : '1')
              ? { promotion: 'q' as const }
              : {}),
          }))
        : [];
    return moves.filter((move) => move.from === from);
  }
  const options = candidates(origin);
  const draggedPiece = drag.drag ? projected.get(drag.drag.from) : undefined;
  function dispatch(move: Ply & { pieceId?: string }) {
    if (move.pieceId && premoves) premoves.enqueue({ ...move, pieceId: move.pieceId });
    else onMove(move);
    setSelected(null);
  }

  function attemptMove(from: Square, to: Square) {
    const source = projected.get(from);
    if (disabled || promotion || source?.color !== human || (!planning && chess.turn() !== human))
      return;
    const move = candidates(from).find((option) => option.to === to);
    if (!move) return;
    const intent = { from, to, ...(planning ? { pieceId: source.id } : {}) };
    if (move.promotion) {
      setSelected(from);
      setPromotion(intent);
    } else dispatch(intent);
  }
  function choose(square: Square) {
    if (disabled || promotion) return;
    if (selected && options.some((option) => option.to === square)) attemptMove(selected, square);
    else setSelected(projected.get(square)?.color === human ? square : null);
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
        Toque ou clique na origem e no destino; com mouse, também é possível arrastar a peça. Use as
        setas para navegar, Enter para selecionar e Esc para cancelar. Durante a vez do adversário,
        selecione pré-movimentos; Esc limpa toda a fila.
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
            drag.start(
              event,
              square,
              projected.get(square)?.color === human && (planning || chess.turn() === human),
            );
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
              data-square={square}
              type="button"
              className={`${styles.square} ${dark ? styles.dark : styles.light} ${destination ? styles.destination : ''} ${lastMove && (lastMove.from === square || lastMove.to === square) ? styles.lastMove : ''} ${inCheck && realPiece?.type === 'k' && realPiece.color === chess.turn() ? styles.check : ''}`}
              tabIndex={square === focus ? 0 : -1}
              aria-pressed={origin === square}
              aria-label={`${square}${piece ? ` ${names[piece.type]} ${piece.color === 'w' ? 'branco' : 'preto'}` : ' vazia'}${destination ? (planning ? ' destino de pré-movimento' : ' destino legal') : ''}${queued.length ? ` pré-movimentos ${queued.join(', ')}` : ''}`}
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
