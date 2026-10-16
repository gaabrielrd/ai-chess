import { clockDeadline } from '../model/timeControl';
import { useCallback, useEffect, useState } from 'react';
import { canClaimDraw, claimableMoves, replay } from '@/features/chess';
import { randomDrawDecision, engineMove } from '@/features/ai-player';
import {
  answerDraw,
  claimDraw,
  computerCanClaim,
  moveGame,
  offerDraw,
  type LocalGame,
} from '../model/localGame';
import { LOCAL_GAMES_KEY, type LocalRepository } from '../services/localRepository';

function read(repository: LocalRepository) {
  try {
    return { games: repository.list(), error: '' };
  } catch (error) {
    return {
      games: [] as LocalGame[],
      error: error instanceof Error ? error.message : 'Não foi possível ler os jogos.',
    };
  }
}
export function useLocalGames(repository: LocalRepository, activeId: string | undefined) {
  const [data, setData] = useState(() => read(repository));
  const [busy, setBusy] = useState(false);
  const active = data.games.find((game) => game.id === activeId);
  const reload = useCallback(() => {
    setData(read(repository));
  }, [repository]);
  const report = useCallback((error: unknown) => {
    setData((current) => ({
      ...current,
      error: error instanceof Error ? error.message : 'Não foi possível salvar.',
    }));
  }, []);
  const save = useCallback(
    async (game: LocalGame, expected: number | null) => {
      setBusy(true);
      try {
        const saved = await repository.save(game, expected);
        setData({ games: repository.list(), error: '' });
        return saved;
      } catch (error) {
        report(error);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [repository, report],
  );
  const update = useCallback(
    async (change: (game: LocalGame) => LocalGame) => {
      if (!active || busy || data.error) return null;
      try {
        return await save(change(active), active.revision);
      } catch (error) {
        report(error);
        return null;
      }
    },
    [active, busy, data.error, report, save],
  );
  const remove = async (game: LocalGame) => {
    setBusy(true);
    try {
      await repository.remove(game.id, game.revision);
      reload();
      return true;
    } catch (error) {
      report(error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    const listener = (event: StorageEvent) => {
      if (event.key === LOCAL_GAMES_KEY || event.key === null) reload();
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }, [reload]);
  useEffect(() => {
    let cancelled = false;
    const reconcile = () => {
      void repository
        .reconcile()
        .then((games) => {
          if (!cancelled) setData({ games, error: '' });
        })
        .catch((error: unknown) => {
          if (!cancelled) report(error);
        });
    };
    const deadlines = data.games.flatMap((game) => {
      const deadline = !game.outcome && game.clock ? clockDeadline(game.clock) : null;
      return deadline === null ? [] : [deadline];
    });
    const timer = deadlines.length
      ? window.setTimeout(
          reconcile,
          Math.min(2147483647, Math.max(0, Math.min(...deadlines) - Date.now())),
        )
      : undefined;
    const resume = () => {
      reload();
    };
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [data.games, repository, reload, report]);
  useEffect(() => {
    if (!active || active.outcome || busy || data.error || active.drawOffer === 'computer') return;
    const humanTurn = replay(active).chess.turn() === active.human;
    if (humanTurn && active.drawOffer !== 'human') return;
    const snapshot = active;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      async function respond() {
        if (snapshot.drawOffer === 'human') {
          await update((game) => answerDraw(game, randomDrawDecision('accept')));
        } else if (canClaimDraw(snapshot) || claimableMoves(snapshot).length > 0) {
          await update((game) => claimDraw(game, computerCanClaim(game)));
        } else if (
          snapshot.computerOfferedAt !== snapshot.moves.length &&
          randomDrawDecision('offer')
        ) {
          await update((game) => offerDraw(game, 'computer'));
        } else {
          const move = await engineMove(snapshot, snapshot.difficulty, controller.signal);
          controller.signal.throwIfAborted();
          await update((game) => moveGame(game, move, 'engine'));
        }
      }
      void respond().catch((error: unknown) => {
        if (!controller.signal.aborted) report(error);
      });
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [active, busy, data.error, update, report]);
  return { ...data, active, busy, reload, save, update, remove };
}
