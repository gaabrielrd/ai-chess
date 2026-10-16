import { replay, automaticOutcome } from '@/features/chess';
import { LOCAL_DIFFICULTIES } from '@/features/ai-player';
import { createClock, expireClock, parseClock, transitionClock } from '../model/timeControl';
import type { LocalGame } from '../model/localGame';

export const LOCAL_GAMES_KEY = 'ai-chess:local:v1';
interface Catalog {
  version: 3;
  games: LocalGame[];
}
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

function validate(value: unknown): value is LocalGame {
  if (
    !object(value) ||
    value.clock === undefined ||
    typeof value.id !== 'string' ||
    !value.id ||
    !['w', 'b'].includes(String(value.human)) ||
    !Number.isSafeInteger(value.revision) ||
    Number(value.revision) < 0 ||
    !Array.isArray(value.moves) ||
    !['createdAt', 'updatedAt', 'lastMoveAt'].every(
      (key) => typeof value[key] === 'string' && Number.isFinite(Date.parse(value[key])),
    ) ||
    !(
      value.computerOfferedAt === null ||
      (Number.isSafeInteger(value.computerOfferedAt) && Number(value.computerOfferedAt) >= 0)
    ) ||
    !LOCAL_DIFFICULTIES.some((level) => level.value === value.difficulty) ||
    typeof value.message !== 'string' ||
    (value.drawOffer !== null && value.drawOffer !== 'human' && value.drawOffer !== 'computer') ||
    (value.initialFen !== undefined && typeof value.initialFen !== 'string')
  )
    return false;
  const game = value as unknown as LocalGame;
  try {
    const chess = replay({ moves: [], initialFen: game.initialFen }).chess;
    for (const move of game.moves) {
      if (
        !object(move) ||
        (move.source !== 'human' && move.source !== 'random' && move.source !== 'engine') ||
        typeof move.at !== 'string' ||
        !Number.isFinite(Date.parse(move.at)) ||
        (chess.turn() === game.human) !== (move.source === 'human') ||
        chess.move(move).san !== move.san
      )
        return false;
    }
    if (
      game.outcome !== null &&
      (!object(game.outcome) ||
        ![null, 'w', 'b'].includes(game.outcome.winner) ||
        typeof game.outcome.reason !== 'string')
    )
      return false;
    if (game.outcome && game.drawOffer) return false;
    parseClock(game.clock, chess.turn(), !!game.outcome);
    const ending = automaticOutcome(game);
    return (
      !ending || (game.outcome?.winner === ending.winner && game.outcome.reason === ending.reason)
    );
  } catch {
    return false;
  }
}

export function createLocalRepository(storage: Storage, lock: <T>(task: () => T) => Promise<T>) {
  function write(catalog: Catalog) {
    try {
      storage.setItem(LOCAL_GAMES_KEY, JSON.stringify(catalog));
    } catch {
      throw new Error(
        'Não foi possível salvar no navegador. Verifique o espaço e a permissão de armazenamento.',
      );
    }
  }
  function read(): Catalog {
    let raw: string | null;
    try {
      raw = storage.getItem(LOCAL_GAMES_KEY);
    } catch {
      throw new Error(
        'Não foi possível ler os jogos. Verifique a permissão de armazenamento do navegador.',
      );
    }
    if (raw === null) return { version: 3, games: [] };
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error('Dados locais inválidos. Os dados originais foram preservados.');
    }
    // Additive migration: preserve old histories and random move provenance.
    if (object(data) && data.version === 1 && Array.isArray(data.games)) {
      data = {
        ...data,
        version: 2,
        games: data.games.map((game: unknown) =>
          object(game) ? { ...game, difficulty: game.difficulty ?? 'easy' } : game,
        ),
      };
    }
    if (object(data) && data.version === 2 && Array.isArray(data.games)) {
      data = {
        ...data,
        version: 3,
        games: data.games.map((game: unknown) => (object(game) ? { ...game, clock: null } : game)),
      };
    }
    if (
      !object(data) ||
      data.version !== 3 ||
      !Array.isArray(data.games) ||
      !data.games.every(validate) ||
      new Set(data.games.map((game) => game.id)).size !== data.games.length
    )
      throw new Error(
        'Dados locais incompatíveis ou inválidos. Os dados originais foram preservados.',
      );
    return data as unknown as Catalog;
  }
  function list() {
    return [...read().games].sort((a, b) => b.lastMoveAt.localeCompare(a.lastMoveAt));
  }
  function save(game: LocalGame, expected: number | null) {
    return lock(() => {
      const catalog = read();
      const current = catalog.games.find((entry) => entry.id === game.id);
      if ((current?.revision ?? null) !== expected)
        throw new Error('Esta partida mudou em outra aba. Recarregue os jogos antes de continuar.');
      const now = Date.now();
      const expired = current ? expireClock(current, now) : null;
      const candidate = expired?.outcome && !current?.outcome ? expired : game;
      const clock = current
        ? transitionClock(
            current.clock,
            candidate.moves.length > current.moves.length,
            !!candidate.outcome,
            now,
          )
        : game.clock && !game.outcome && !game.moves.length
          ? createClock(game.clock.preset, now)
          : (game.clock ?? null);
      const next = {
        ...candidate,
        clock: expired?.outcome && !current?.outcome ? expired.clock : clock,
        revision: (expected ?? -1) + 1,
        updatedAt: new Date().toISOString(),
      };
      if (!validate(next)) throw new Error('A partida é inválida e não foi salva.');
      catalog.games = [...catalog.games.filter((entry) => entry.id !== game.id), next];
      write(catalog);
      return next;
    });
  }
  function remove(id: string, expected: number) {
    return lock(() => {
      const catalog = read();
      if (catalog.games.find((game) => game.id === id)?.revision !== expected)
        throw new Error('Esta partida mudou. Recarregue antes de excluir.');
      write({ version: 3, games: catalog.games.filter((game) => game.id !== id) });
    });
  }
  function reconcile() {
    return lock(() => {
      const catalog = read();
      const now = Date.now();
      let changed = false;
      catalog.games = catalog.games.map((game) => {
        const next = expireClock(game, now);
        if (next === game) return game;
        changed = true;
        return { ...next, revision: game.revision + 1, updatedAt: new Date(now).toISOString() };
      });
      if (changed) write(catalog);
      return list();
    });
  }
  return { list, save, remove, reconcile };
}

export function browserRepository() {
  return createLocalRepository(window.localStorage, <T>(task: () => T): Promise<T> => {
    if (!navigator.locks)
      return Promise.reject(
        new Error('Este navegador não permite gravação local segura. Use Chromium atualizado.'),
      );
    return navigator.locks.request(LOCAL_GAMES_KEY, task);
  });
}
export type LocalRepository = ReturnType<typeof createLocalRepository>;
