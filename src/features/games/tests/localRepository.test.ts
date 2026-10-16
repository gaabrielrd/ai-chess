import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, moveGame } from '../model/localGame';
import {
  browserRepository,
  createLocalRepository,
  LOCAL_GAMES_KEY,
} from '../services/localRepository';
const unlocked = <T>(task: () => T) => Promise.resolve().then(task);
const repository = () => createLocalRepository(localStorage, unlocked);
beforeEach(() => localStorage.clear());

describe('persistência local', () => {
  it('cria, retoma, ordena por último movimento e exclui', async () => {
    const repo = repository();
    expect(repo.list()).toEqual([]);
    const first = await repo.save({ ...newGame('w'), lastMoveAt: '2026-01-01T00:00:00Z' }, null);
    const second = await repo.save({ ...newGame('b'), lastMoveAt: '2026-02-01T00:00:00Z' }, null);
    expect(
      repository()
        .list()
        .map((g) => g.id),
    ).toEqual([second.id, first.id]);
    const moved = await repo.save(
      moveGame(first, { from: 'e2', to: 'e4' }, 'human'),
      first.revision,
    );
    expect(moved.revision).toBe(1);
    expect(repository().list()[0]?.moves[0]?.san).toBe('e4');
    await repo.remove(second.id, second.revision);
    expect(repo.list()).toHaveLength(1);
  });
  it('migra v1 sem perder histórico e grava v3 com dificuldade e sem relógio', async () => {
    const moved = moveGame(
      moveGame(newGame('w'), { from: 'e2', to: 'e4' }, 'human'),
      { from: 'e7', to: 'e5' },
      'random',
    );
    const legacy = { ...moved } as Partial<typeof moved>;
    delete legacy.difficulty;
    localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify({ version: 1, games: [legacy] }));
    const raw = localStorage.getItem(LOCAL_GAMES_KEY);
    const repo = repository();
    expect(repo.list()[0]).toMatchObject({ difficulty: 'easy', moves: moved.moves });
    expect(localStorage.getItem(LOCAL_GAMES_KEY)).toBe(raw);
    const saved = await repo.save(repo.list()[0]!, 0);
    expect(saved.difficulty).toBe('easy');
    expect(
      (JSON.parse(localStorage.getItem(LOCAL_GAMES_KEY)!) as { version: number }).version,
    ).toBe(3);
    const reply = moveGame(
      { ...newGame('b'), difficulty: 'hard' },
      { from: 'e2', to: 'e4' },
      'engine',
    );
    await repo.save(reply, null);
    expect(
      repository()
        .list()
        .find((g) => g.id === reply.id),
    ).toMatchObject({ difficulty: 'hard', moves: [{ source: 'engine' }] });
  });
  it('rejeita dificuldade inválida e v2 sem dificuldade preservando dados', () => {
    const missing: Partial<ReturnType<typeof newGame>> = { ...newGame('w') };
    delete missing.difficulty;
    for (const game of [missing, { ...newGame('w'), difficulty: 'expert' }]) {
      const raw = JSON.stringify({ version: 2, games: [game] });
      localStorage.setItem(LOCAL_GAMES_KEY, raw);
      expect(() => repository().list()).toThrow('preservados');
      expect(localStorage.getItem(LOCAL_GAMES_KEY)).toBe(raw);
    }
  });
  it('rejeita revisão antiga em gravação e exclusão', async () => {
    const repo = repository();
    const saved = await repo.save(newGame('w'), null);
    await expect(repo.save(saved, null)).rejects.toThrow('outra aba');
    await expect(repo.remove(saved.id, 9)).rejects.toThrow('mudou');
    await repo.save(saved, saved.revision);
    await expect(repo.save(saved, saved.revision)).rejects.toThrow('outra aba');
  });
  it.each(['{', '{"version":4,"games":[]}', '{"version":1,"games":[{}]}'])(
    'preserva dados inválidos %s',
    (raw) => {
      localStorage.setItem(LOCAL_GAMES_KEY, raw);
      expect(() => repository().list()).toThrow('preservados');
      expect(localStorage.getItem(LOCAL_GAMES_KEY)).toBe(raw);
    },
  );
  it('valida san, autoria, duplicatas, desfecho e formato antes de gravar', async () => {
    const repo = repository();
    await expect(
      repo.save({ ...newGame('w'), revision: -1, human: 'z' as 'w' }, null),
    ).rejects.toThrow();
    const game = newGame('w');
    const moved = moveGame(game, { from: 'e2', to: 'e4' }, 'human');
    for (const bad of [
      { ...moved, moves: [{ ...moved.moves[0]!, san: 'e5' }] },
      { ...moved, moves: [{ ...moved.moves[0]!, source: 'random' }] },
      { ...game, createdAt: 'bad' },
      {
        ...game,
        moves: [{ from: 'e2', to: 'e5', source: 'human', san: 'e5', at: game.createdAt }],
      },
      { ...game, outcome: { winner: 'x', reason: 'bad' } },
      { ...game, outcome: { winner: null, reason: 'empate' }, drawOffer: 'human' },
      { ...game, initialFen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', outcome: null },
    ]) {
      localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify({ version: 1, games: [bad] }));
      expect(() => repo.list()).toThrow('inválidos');
    }
    localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify({ version: 1, games: [game, game] }));
    expect(() => repo.list()).toThrow();
  });
  it('não confirma sucesso quando o navegador recusa gravar', async () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('Quota esgotada');
      },
    } as unknown as Storage;
    await expect(createLocalRepository(storage, unlocked).save(newGame('w'), null)).rejects.toThrow(
      'Não foi possível salvar',
    );
  });
  it('explica bloqueio de leitura sem apagar dados', () => {
    const storage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    } as unknown as Storage;
    expect(() => createLocalRepository(storage, unlocked).list()).toThrow(
      'permissão de armazenamento',
    );
  });
  it('usa Web Locks e falha com segurança se não houver suporte', async () => {
    vi.stubGlobal('navigator', {
      locks: {
        request: vi.fn((_name: string, action: () => unknown) => Promise.resolve(action())),
      },
    });
    await browserRepository().save(newGame('w'), null);
    expect(repository().list()).toHaveLength(1);
    vi.stubGlobal('navigator', {});
    await expect(browserRepository().save(newGame('w'), null)).rejects.toThrow('Chromium');
    vi.unstubAllGlobals();
  });
});

it('migra v2 sem relógio e preserva o histórico ao gravar v3', async () => {
  const legacy = { ...newGame('w') };
  delete legacy.clock;
  localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify({ version: 2, games: [legacy] }));
  const repo = repository();
  const game = repo.list()[0]!;
  expect(game.clock).toBeNull();
  await repo.save(game, game.revision);
  expect((JSON.parse(localStorage.getItem(LOCAL_GAMES_KEY)!) as { version: number }).version).toBe(
    3,
  );
});

it('confere expiração dentro do lock, sem aceitar jogada preparada antes do prazo', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000000);
    const repo = repository();
    const game = await repo.save(newGame('w', Math.random, 'medium', '2+1'), null);
    vi.setSystemTime(1001000);
    const proposed = moveGame(game, { from: 'e2', to: 'e4' }, 'human');
    vi.setSystemTime(1120000);
    const ended = await repo.save(proposed, game.revision);
    expect(ended.moves).toHaveLength(0);
    expect(ended.outcome).toEqual({ winner: 'b', reason: 'Tempo esgotado' });
    expect(ended.clock?.remaining.w).toBe(0);
    expect(ended.clock?.active).toBeNull();
    await expect(repo.save(proposed, game.revision)).rejects.toThrow('outra aba');
    await repo.reconcile();
    expect(repo.list()[0]?.revision).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});

it('retoma por instantes persistidos e reconcilia expiração sem duplicar resultado', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000000);
    const repo = repository();
    const game = await repo.save(newGame('w', Math.random, 'medium', '1+0'), null);
    vi.setSystemTime(1060001);
    await Promise.all([repo.reconcile(), repository().reconcile()]);
    const ended = repository().list()[0]!;
    expect(ended.outcome?.reason).toBe('Tempo esgotado');
    expect(ended.revision).toBe(game.revision + 1);
    expect(ended.clock?.startedAt).toBe(1060000);
    vi.setSystemTime(9999999);
    await repository().reconcile();
    expect(repository().list()[0]).toEqual(ended);
  } finally {
    vi.useRealTimers();
  }
});

it('não aceita estado inválido de relógio e não confirma expiração se a escrita falhar', async () => {
  const game = newGame('w', Math.random, 'medium', '1+0');
  const invalid = { ...game, clock: { ...game.clock!, remaining: { w: -1, b: 10 } } };
  localStorage.setItem(LOCAL_GAMES_KEY, JSON.stringify({ version: 3, games: [invalid] }));
  expect(() => repository().list()).toThrow('inválidos');
  expect(
    (
      JSON.parse(localStorage.getItem(LOCAL_GAMES_KEY)!) as {
        games: { clock: { remaining: { w: number } } }[];
      }
    ).games[0]!.clock.remaining.w,
  ).toBe(-1);
  const expired = { ...game, clock: { ...game.clock!, startedAt: 0 } };
  const raw = JSON.stringify({ version: 3, games: [expired] });
  const storage = {
    getItem: () => raw,
    setItem: () => {
      throw new Error('Quota');
    },
  } as unknown as Storage;
  const repo = createLocalRepository(storage, unlocked);
  await expect(repo.reconcile()).rejects.toThrow('Não foi possível salvar');
  expect(repo.list()[0]?.outcome).toBeNull();
});
