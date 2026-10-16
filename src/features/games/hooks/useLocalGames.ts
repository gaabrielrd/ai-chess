import { useCallback, useEffect, useState } from 'react';
import { canClaimDraw, claimableMoves, replay } from '@/features/chess';
import { randomDrawDecision, randomMove } from '@/features/ai-player';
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
      if (!active || busy || data.error) return;
      try {
        await save(change(active), active.revision);
      } catch (error) {
        report(error);
      }
    },
    [active, busy, data.error, report, save],
  );
  const remove = async (game: LocalGame) => {
    setBusy(true);
    try {
      await repository.remove(game.id, game.revision);
      reload();
    } catch (error) {
      report(error);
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
    if (!active || active.outcome || busy || data.error || active.drawOffer === 'computer') return;
    const humanTurn = replay(active).chess.turn() === active.human;
    if (humanTurn && active.drawOffer !== 'human') return;
    const timer = window.setTimeout(() => {
      void update((game) => {
        if (game.drawOffer === 'human') return answerDraw(game, randomDrawDecision('accept'));
        if (canClaimDraw(game) || claimableMoves(game).length > 0)
          return claimDraw(game, computerCanClaim(game));
        if (game.computerOfferedAt !== game.moves.length && randomDrawDecision('offer'))
          return offerDraw(game, 'computer');
        return moveGame(game, randomMove(game), 'random');
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [active, busy, data.error, update]);
  return { ...data, active, busy, reload, save, update, remove };
}
