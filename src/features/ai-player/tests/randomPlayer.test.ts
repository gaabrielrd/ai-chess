import { describe, expect, it } from 'vitest';
import { legalMoves } from '@/features/chess';
import { randomMove, randomDrawDecision } from '../services/randomPlayer';

describe('oponente aleatório', () => {
  it('sorteia somente movimentos legais e permite reprodução por fonte controlada', () => {
    const position = { moves: [] };
    const legal = legalMoves(position);
    expect(randomMove(position, () => 0)).toEqual(legal[0]);
    expect(randomMove(position, () => 0.99999)).toEqual(legal.at(-1));
    for (let i = 0; i < 20; i++) expect(legal).toContainEqual(randomMove(position, () => i / 20));
  });
  it('rejeita posições sem jogadas e fontes inválidas', () => {
    expect(() => randomMove({ moves: [], initialFen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1' })).toThrow(
      'Não há movimentos legais',
    );
    for (const sample of [-1, 1, NaN, Infinity])
      expect(() => randomMove({ moves: [] }, () => sample)).toThrow('Fonte aleatória inválida');
  });
  it('simula decisões de empate conforme política explícita', () => {
    expect(randomDrawDecision('offer', () => 0)).toBe(true);
    expect(randomDrawDecision('offer', () => 0.1)).toBe(false);
    expect(randomDrawDecision('accept', () => 0.49)).toBe(true);
    expect(randomDrawDecision('accept', () => 0.5)).toBe(false);
  });
});
