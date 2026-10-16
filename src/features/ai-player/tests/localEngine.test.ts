import { describe, expect, it, vi } from 'vitest';
import { legalMoves, replay, type Position } from '@/features/chess';
import { engineMove, analyzePosition, LOCAL_DIFFICULTIES } from '../services/localEngine';

const levels = LOCAL_DIFFICULTIES.map((level) => level.value);
describe('motor local', () => {
  it.each(levels)('%s joga legalmente nas duas cores sem alterar a posição', async (level) => {
    for (const moves of [[], [{ from: 'e2', to: 'e4' }]] as Position['moves'][]) {
      const position = { moves };
      const before = JSON.stringify(position);
      const move = await engineMove(position, level);
      expect(legalMoves(position)).toEqual(expect.arrayContaining([expect.objectContaining(move)]));
      expect(JSON.stringify(position)).toBe(before);
    }
  });
  it.each(levels)('%s encontra mate em um para brancas e pretas', async (level) => {
    for (const initialFen of ['7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', '8/8/8/8/8/6k1/5q2/7K b - - 0 1']) {
      const position = { moves: [], initialFen };
      const move = await engineMove(position, level);
      expect(replay({ ...position, moves: [move] }).chess.isCheckmate()).toBe(true);
    }
  });
  it('Médio e Difícil evitam perder a dama por uma torre protegida', async () => {
    const position = { moves: [], initialFen: 'r5k1/r7/8/8/8/8/8/Q5K1 w - - 0 1' };
    expect(await engineMove(position, 'easy')).toMatchObject({ from: 'a1', to: 'a7' });
    for (const level of ['medium', 'hard'] as const) {
      expect(await engineMove(position, level)).not.toMatchObject({ from: 'a1', to: 'a7' });
    }
  });
  it('promove legalmente e prefere a dama', async () => {
    const position = { moves: [], initialFen: '7k/P7/8/8/8/8/8/7K w - - 0 1' };
    expect(await engineMove(position, 'medium')).toMatchObject({
      from: 'a7',
      to: 'a8',
      promotion: 'q',
    });
  });
  it('escapa de xeque sem expor o rei', async () => {
    const position = { moves: [], initialFen: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1' };
    const move = await engineMove(position, 'medium');
    expect(legalMoves(position)).toEqual(expect.arrayContaining([expect.objectContaining(move)]));
  });
  it.each([
    '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1',
    '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1',
    '7k/8/8/8/8/8/8/7K w - - 0 1',
  ])('recusa posição encerrada %s', async (initialFen) => {
    await expect(engineMove({ moves: [], initialFen }, 'hard')).rejects.toThrow('partida ativa');
  });
  it('cancela antes e durante a busca', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(engineMove({ moves: [] }, 'hard', controller.signal)).rejects.toThrow();
    const pending = new AbortController();
    const search = engineMove({ moves: [] }, 'hard', pending.signal);
    setTimeout(() => pending.abort(), 0);
    await expect(search).rejects.toThrow();
  });
  it('mantém a melhor iteração completa quando o prazo termina', async () => {
    const expected = await engineMove({ moves: [] }, 'easy');
    const clock = vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValue(2000);
    try {
      expect(await engineMove({ moves: [] }, 'hard')).toEqual(expected);
    } finally {
      clock.mockRestore();
    }
  });
  it('considera empates automáticos na árvore sem tratar 50 movimentos como término', async () => {
    for (const initialFen of [
      '4k3/8/8/8/8/8/8/R3K3 w - - 149 80',
      '4k3/8/8/8/8/8/8/R3K3 w - - 99 80',
    ]) {
      const position = { moves: [], initialFen };
      const move = await engineMove(position, 'medium');
      expect(legalMoves(position)).toEqual(expect.arrayContaining([expect.objectContaining(move)]));
    }
  });
});

describe('avaliação da posição', () => {
  it('usa a perspectiva das brancas independentemente do turno', async () => {
    for (const turn of ['w', 'b']) {
      const white = await analyzePosition({
        moves: [],
        initialFen: `4k3/8/8/8/8/8/8/R3K3 ${turn} - - 0 1`,
      });
      const black = await analyzePosition({
        moves: [],
        initialFen: `r3k3/8/8/8/8/8/8/4K3 ${turn} - - 0 1`,
      });
      expect(white.kind).toBe('score');
      expect(black.kind).toBe('score');
      if (white.kind === 'score' && black.kind === 'score') {
        expect(white.pawns).toBeGreaterThan(4);
        expect(black.pawns).toBeLessThan(-4);
      }
    }
  });
  it('estima equilíbrio na posição inicial', async () => {
    const result = await analyzePosition({ moves: [] });
    expect(result).toEqual({ kind: 'score', pawns: 0 });
  });
  it('distingue mate encontrado, mate ocorrido e empate', async () => {
    expect(
      await analyzePosition({ moves: [], initialFen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1' }),
    ).toEqual({ kind: 'mate', winner: 'w', moves: 1 });
    expect(
      await analyzePosition({ moves: [], initialFen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1' }),
    ).toEqual({ kind: 'mate', winner: 'w', moves: 0 });
    expect(
      await analyzePosition({ moves: [], initialFen: '8/8/8/8/8/6k1/6q1/7K w - - 0 1' }),
    ).toEqual({ kind: 'mate', winner: 'b', moves: 0 });
    expect(await analyzePosition({ moves: [], initialFen: '7k/8/8/8/8/8/8/7K w - - 0 1' })).toEqual(
      { kind: 'draw' },
    );
  });
  it('cancela análise quando a posição fica obsoleta', async () => {
    const controller = new AbortController();
    const result = analyzePosition({ moves: [] }, controller.signal);
    controller.abort();
    await expect(result).rejects.toThrow();
  });
});

it('aprofunda níveis completos consecutivos sem alterar posição e cancela o próximo', async () => {
  const { deepenPosition } = await import('../services/localEngine');
  const position = { moves: [], initialFen: '8/8/8/8/8/4k3/7P/4K3 w - - 0 1' };
  const before = JSON.stringify(position);
  const controller = new AbortController();
  const depths: number[] = [];
  await expect(
    deepenPosition(
      position,
      (progress) => {
        depths.push(progress.depth);
        if (progress.depth === 3) controller.abort();
      },
      controller.signal,
    ),
  ).rejects.toThrow();
  expect(depths).toEqual([1, 2, 3]);
  expect(JSON.stringify(position)).toBe(before);
});
it('encerra aprofundamento em empate ou mate comprovado', async () => {
  const { deepenPosition } = await import('../services/localEngine');
  const next = vi.fn();
  await deepenPosition({ moves: [], initialFen: '7k/8/8/8/8/8/8/7K w - - 0 1' }, next);
  expect(next).toHaveBeenLastCalledWith({ evaluation: { kind: 'draw' }, depth: 0 });
  await deepenPosition({ moves: [], initialFen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1' }, next);
  expect(next).toHaveBeenLastCalledWith({
    evaluation: { kind: 'mate', winner: 'w', moves: 1 },
    depth: 1,
  });
});
