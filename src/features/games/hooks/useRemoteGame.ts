import { useCallback, useEffect, useRef, useState } from 'react';
import { replay } from '@/features/chess';
import { type RemoteGame } from '../model/remoteGame';
import {
  remoteGameError,
  type GameCommand,
  type RemoteGamesService,
} from '../services/remoteGames';

export function useRemoteGame(service: RemoteGamesService, id: string, ownerUid: string) {
  const [game, setGame] = useState<RemoteGame | null>(null);
  const [loading, setLoading] = useState(true),
    [synced, setSynced] = useState(false);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [waiting, setWaiting] = useState(false);
  const [version, setVersion] = useState(0),
    [clock, setClock] = useState(Date.now);
  const mutating = useRef(false),
    advancing = useRef(false),
    attempts = useRef(new Set<string>());
  useEffect(() => {
    return service.watch(
      id,
      ownerUid,
      (value, confirmed) => {
        setGame(value);
        setSynced(confirmed);
        setLoading(false);
      },
      (failure) => {
        setGame(null);
        setError(remoteGameError(failure));
        setLoading(false);
      },
    );
  }, [service, id, ownerUid, version]);
  useEffect(() => {
    if (game?.ai.phase !== 'thinking') return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [game?.ai.phase]);
  const execute = useCallback(
    async (command: GameCommand) => {
      const ai = command.action === 'advance';
      if (ai ? advancing.current : mutating.current) return false;
      if (ai) {
        advancing.current = true;
        setWaiting(true);
      } else {
        mutating.current = true;
        setBusy(true);
      }
      setError('');
      try {
        await service.command(command);
        return true;
      } catch (failure) {
        setError(remoteGameError(failure));
        return false;
      } finally {
        if (ai) {
          advancing.current = false;
          setWaiting(false);
        } else {
          mutating.current = false;
          setBusy(false);
        }
      }
    },
    [service],
  );
  const needsAi =
    !!game &&
    !game.outcome &&
    (game.drawOffer === 'human' || (!game.drawOffer && replay(game).chess.turn() !== game.human));
  const leaseActive = game?.ai.phase === 'thinking' && (game.ai.leaseUntil ?? 0) > clock;
  useEffect(() => {
    if (
      !game ||
      loading ||
      !needsAi ||
      !synced ||
      error ||
      busy ||
      waiting ||
      leaseActive ||
      game.ai.phase === 'error'
    )
      return;
    const key = `${game.id}:${game.revision}:${game.ai.leaseUntil ?? 'idle'}`;
    if (attempts.current.has(key)) return;
    attempts.current.add(key);
    void execute({ action: 'advance', id, revision: game.revision });
  }, [game, loading, needsAi, synced, error, busy, waiting, leaseActive, execute, id]);
  return {
    game,
    loading,
    synced,
    error,
    busy,
    waiting,
    needsAi,
    leaseActive,
    reload: () => {
      attempts.current.clear();
      setError('');
      setLoading(true);
      setVersion((value) => value + 1);
    },
    retry: () => game && execute({ action: 'advance', id, revision: game.revision }),
    action: (action: GameCommand['action'], extra: Partial<GameCommand> = {}) =>
      game
        ? execute({ action, id, revision: game.revision, commandId: crypto.randomUUID(), ...extra })
        : Promise.resolve(false),
  };
}
