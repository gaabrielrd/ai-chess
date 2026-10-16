import { useCallback, useEffect, useRef, useState } from 'react';
import {
  legalMoves,
  projectPremoves,
  replay,
  type Color,
  type Outcome,
  type Ply,
  type Premove,
  type Position,
} from '@/features/chess';

interface Game extends Position {
  human: Color;
  outcome: Outcome | null;
  drawOffer: string | null;
}
interface Options {
  scope: string;
  game: Game | null | undefined;
  ready: boolean;
  failed: boolean;
  suspended: boolean;
  submit: (move: Ply) => Promise<boolean>;
}
const key = (move: Ply) => `${move.from}${move.to}${move.promotion ?? ''}`;
type Queue = {
  scope: string;
  items: Premove[];
  base: Position;
  flight: Premove | null;
};

export function usePremoves({ scope, game, ready, failed, suspended, submit }: Options) {
  const [view, setView] = useState<Queue | null>(null);
  const current = useRef<Queue | null>(null);
  const [message, setMessage] = useState('');
  const publish = useCallback((queue: Queue | null) => {
    current.current = queue;
    setView(queue);
  }, []);
  const clear = useCallback(
    (reason = 'Fila de pré-movimentos limpa.') => {
      if (!current.current) return;
      publish(null);
      setMessage(reason);
    },
    [publish],
  );
  const enqueue = (move: Premove) => {
    if (!game || !ready || failed || game.outcome || game.drawOffer) return;
    const queue = current.current;
    publish(
      queue?.scope === scope
        ? { ...queue, items: [...queue.items, move] }
        : { scope, base: game, items: [move], flight: null },
    );
    setMessage('');
  };
  useEffect(
    () => () => {
      current.current = null;
    },
    [],
  );
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape') clear();
    };
    // Capture also handles Escape consumed by a modal or a popover.
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, [clear]);
  useEffect(() => {
    let disposed = false;
    const pump = () => {
      if (disposed) return;
      let queue = current.current;
      if (!queue) return;
      if (queue.scope !== scope || !game || game.outcome || failed) {
        clear('Fila cancelada: a partida terminou ou ficou indisponível.');
        return;
      }
      if (!ready) return;
      const prefix = queue.base.moves;
      if (
        queue.base.initialFen !== game.initialFen ||
        prefix.length > game.moves.length ||
        prefix.some((move, index) => key(move) !== key(game.moves[index]!))
      ) {
        clear('Fila cancelada: a posição da partida mudou.');
        return;
      }
      const added = game.moves.slice(prefix.length);
      const turn = replay(queue.base).chess.turn();
      let acknowledged = false;
      for (let index = 0; index < added.length; index++) {
        const humanMove = (index % 2 === 0 ? turn : turn === 'w' ? 'b' : 'w') === game.human;
        if (humanMove) {
          if (acknowledged || !queue.flight || key(added[index]!) !== key(queue.flight)) {
            clear('Fila cancelada: houve uma jogada fora da sequência.');
            return;
          }
          acknowledged = true;
        }
      }
      if (added.length) {
        queue = { ...queue, base: game, flight: acknowledged ? null : queue.flight };
        if (!queue.flight && !queue.items.length) {
          publish(null);
          return;
        }
        publish(queue);
      }
      if (
        queue.flight ||
        !queue.items.length ||
        suspended ||
        game.drawOffer ||
        document.visibilityState === 'hidden' ||
        document.querySelector('dialog[open]') ||
        replay(game).chess.turn() !== game.human
      )
        return;
      const move = queue.items[0]!;
      if (
        projectPremoves(game).get(move.from)?.id !== move.pieceId ||
        !legalMoves(game).some((legal) => key(legal) === key(move))
      ) {
        clear('Fila cancelada: o próximo pré-movimento não é legal nesta posição.');
        return;
      }
      const flight = move;
      publish({ ...queue, items: queue.items.slice(1), flight });
      // Reserve synchronously before dispatch: repeated snapshots cannot submit twice.
      void submit({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {}),
      })
        .then((success) => {
          if (!success && current.current?.flight === flight)
            clear('Fila cancelada: não foi possível confirmar o movimento.');
        })
        .catch(() => {
          if (current.current?.flight === flight)
            clear('Fila cancelada: não foi possível confirmar o movimento.');
        });
    };
    const timer = window.setTimeout(pump, 0);
    const observer = new MutationObserver(pump);
    observer.observe(document.body, { attributes: true, attributeFilter: ['open'], subtree: true });
    document.addEventListener('visibilitychange', pump);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', pump);
    };
  }, [scope, game, ready, failed, suspended, submit, clear, publish, view]);
  const items = view?.scope === scope ? view.items : [];
  return { items, enqueue, clear, message };
}
