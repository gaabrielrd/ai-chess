import { useClockNow } from './useClockNow';
import { clockDeadline } from '../model/timeControl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { play, replay, type Ply } from '@/features/chess';
import { type RemoteGame } from '../model/remoteGame';
import {
  remoteGameError,
  type GameCommand,
  type RemoteGamesService,
} from '../services/remoteGames';

type Operation = { revision: number; settingsRevision?: number };
type PendingMove = { revision: number; game: RemoteGame };

export function useRemoteGame(service: RemoteGamesService, id: string, ownerUid: string) {
  const [saved, setSaved] = useState<RemoteGame | null>(null);
  const clockNow = useClockNow(!!saved?.clock?.active);
  const reconciling = useRef(false);
  const lastReconciliation = useRef(0);
  const latest = useRef<RemoteGame | null>(null);
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [loading, setLoading] = useState(true),
    [synced, setSynced] = useState(false);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [waiting, setWaiting] = useState(false);
  const [version, setVersion] = useState(0),
    [clock, setClock] = useState(Date.now);
  const mutating = useRef<Operation | null>(null),
    advancing = useRef<Operation | null>(null);
  const attempts = useRef(new Set<string>());
  const active = useRef(false);
  const accept = useCallback((value: RemoteGame | null, confirmed: boolean) => {
    if (!active.current) return;
    // A delayed cache/listener event cannot undo a newer confirmed position.
    if (
      value &&
      latest.current &&
      (value.revision < latest.current.revision ||
        (value.settingsRevision ?? 0) < (latest.current.settingsRevision ?? 0))
    )
      return;
    if (confirmed && value && latest.current && value.revision > latest.current.revision)
      setError('');
    latest.current = value;
    setSaved(value);
    setSynced(confirmed);
    setLoading(false);
    if (!confirmed) return;
    setPending((current) =>
      !value || (current && value.revision > current.revision) ? null : current,
    );
    if (
      !value ||
      (mutating.current &&
        (mutating.current.settingsRevision !== undefined
          ? (value.settingsRevision ?? 0) > mutating.current.settingsRevision
          : value.revision > mutating.current.revision))
    ) {
      mutating.current = null;
      setBusy(false);
      setPending(null);
    }
    if (
      !value ||
      (advancing.current &&
        (value.revision > advancing.current.revision || value.ai.phase === 'error'))
    ) {
      advancing.current = null;
      setWaiting(false);
    }
  }, []);
  const refresh = useCallback(async () => {
    const value = await service.read(id, ownerUid);
    accept(value, true);
    return value;
  }, [service, id, ownerUid, accept]);
  useEffect(() => {
    active.current = true;
    const stop = service.watch(id, ownerUid, accept, (failure) => {
      if (!active.current) return;
      latest.current = null;
      setSaved(null);
      setPending(null);
      setError(remoteGameError(failure));
      setLoading(false);
    });
    return () => {
      active.current = false;
      stop();
    };
  }, [service, id, ownerUid, version, accept]);
  useEffect(() => {
    if (saved?.ai.phase !== 'thinking') return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [saved?.ai.phase]);
  const execute = useCallback(
    async (command: GameCommand) => {
      const ai = command.action === 'advance';
      const slot = ai ? advancing : mutating;
      if (slot.current) return false;
      const operation = {
        revision: command.revision ?? 0,
        ...(command.action === 'configure' ? { settingsRevision: command.settingsRevision } : {}),
      };
      slot.current = operation;
      if (ai) setWaiting(true);
      else setBusy(true);
      setError('');
      if (command.action === 'move' && command.move && latest.current) {
        const base = latest.current;
        try {
          const move = play(base, command.move as Ply);
          setPending({
            revision: base.revision,
            game: {
              ...base,
              moves: [...base.moves, { ...move, source: 'human', at: new Date().toISOString() }],
              message: 'Salvando movimento…',
            },
          });
        } catch {
          slot.current = null;
          setBusy(false);
          return false;
        }
      }
      try {
        await service.command(command);
        if (command.action !== 'delete') await refresh();
        return true;
      } catch (failure) {
        // A lost HTTP response does not mean the transaction was rejected.
        try {
          await refresh();
        } catch {
          /* Keep the last position and expose the operation failure. */
        }
        if (active.current && slot.current === operation) {
          setPending(null);
          setError(remoteGameError(failure));
        }
        return slot.current !== operation;
      } finally {
        if (slot.current === operation) {
          slot.current = null;
          if (active.current) {
            if (ai) setWaiting(false);
            else setBusy(false);
          }
        }
      }
    },
    [service, refresh],
  );
  useEffect(() => {
    const deadline = saved?.clock ? clockDeadline(saved.clock) : null;
    if (
      !saved ||
      saved.outcome ||
      deadline === null ||
      clockNow < deadline ||
      !synced ||
      reconciling.current ||
      clockNow - lastReconciliation.current < 1000
    )
      return;
    reconciling.current = true;
    lastReconciliation.current = clockNow;
    void service
      .command({ action: 'reconcile', id, revision: saved.revision })
      .then(refresh)
      .catch((failure: unknown) => {
        if (active.current) setError(remoteGameError(failure));
      })
      .finally(() => {
        reconciling.current = false;
      });
  }, [saved, clockNow, synced, service, id, refresh]);
  const needsAi =
    !!saved &&
    !saved.outcome &&
    (saved.drawOffer === 'human' ||
      (!saved.drawOffer && replay(saved).chess.turn() !== saved.human));
  const leaseActive = saved?.ai.phase === 'thinking' && (saved.ai.leaseUntil ?? 0) > clock;
  // Reconcile stalled listeners without waiting for a page reload. Only one read at a time.
  useEffect(() => {
    let reading = false,
      cancelled = false;
    const check = () => {
      if (reading || cancelled || document.visibilityState === 'hidden') return;
      reading = true;
      void refresh()
        .catch((failure: unknown) => {
          if (!cancelled && (failure as { code?: string })?.code === 'permission-denied') {
            latest.current = null;
            setSaved(null);
            setPending(null);
            setError(remoteGameError(failure));
          }
        })
        .finally(() => {
          reading = false;
        });
    };
    const polling =
      (needsAi && saved?.ai.phase !== 'error' && !error) || busy || pending || waiting;
    const timer = polling ? window.setInterval(check, 5000) : undefined;
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [needsAi, saved?.ai.phase, error, busy, pending, waiting, refresh]);
  useEffect(() => {
    if (
      !saved ||
      loading ||
      !needsAi ||
      !synced ||
      error ||
      busy ||
      pending ||
      waiting ||
      leaseActive ||
      saved.ai.phase === 'error'
    )
      return;
    const key = `${saved.id}:${saved.revision}:${saved.ai.leaseUntil ?? 'idle'}`;
    if (attempts.current.has(key)) return;
    attempts.current.add(key);
    void execute({ action: 'advance', id, revision: saved.revision });
  }, [saved, loading, needsAi, synced, error, busy, pending, waiting, leaseActive, execute, id]);
  return {
    clockNow,
    confirmedGame: saved,
    game: pending && saved && saved.revision <= pending.revision ? pending.game : saved,
    loading,
    synced,
    error,
    busy: busy || !!pending,
    waiting,
    needsAi,
    leaseActive,
    reload: () => {
      attempts.current.clear();
      setError('');
      setLoading(true);
      setVersion((value) => value + 1);
    },
    retry: () => saved && execute({ action: 'advance', id, revision: saved.revision }),
    action: (action: GameCommand['action'], extra: Partial<GameCommand> = {}) =>
      saved
        ? execute({
            action,
            id,
            revision: saved.revision,
            commandId: crypto.randomUUID(),
            ...extra,
          })
        : Promise.resolve(false),
  };
}
