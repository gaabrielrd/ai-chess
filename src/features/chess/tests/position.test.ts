import { describe, expect, it } from 'vitest';
import {
  automaticOutcome,
  canClaimDraw,
  claimableMoves,
  legalMoves,
  play,
  replay,
  type Position,
  type Ply,
} from '../model/position';
const cycle: Ply[] = [
  { from: 'g1', to: 'f3' },
  { from: 'g8', to: 'f6' },
  { from: 'f3', to: 'g1' },
  { from: 'f6', to: 'g8' },
];

describe('regras clássicas', () => {
  it('começa com 20 movimentos legais e rejeita movimentos impossíveis', () => {
    expect(legalMoves({ moves: [] })).toHaveLength(20);
    expect(play({ moves: [] }, { from: 'e2', to: 'e4' }).san).toBe('e4');
    expect(() => play({ moves: [] }, { from: 'e2', to: 'e5' })).toThrow();
    expect(automaticOutcome({ moves: [] })).toBeNull();
  });
  it('permite roque e impede roque através de xeque', () => {
    const initialFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    expect(play({ moves: [], initialFen }, { from: 'e1', to: 'g1' }).san).toBe('O-O');
    expect(() =>
      play(
        { moves: [], initialFen: 'r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1' },
        { from: 'e1', to: 'g1' },
      ),
    ).toThrow();
  });
  it('executa captura en passant e as quatro promoções', () => {
    const enPassant: Position = { initialFen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', moves: [] };
    expect(play(enPassant, { from: 'e5', to: 'd6' }).san).toBe('exd6');
    for (const promotion of ['q', 'r', 'b', 'n'] as const)
      expect(
        play(
          { initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', moves: [] },
          { from: 'a7', to: 'a8', promotion },
        ).promotion,
      ).toBe(promotion);
  });
  it('reconstrói histórico e distingue reivindicação de empate automático', () => {
    const third: Position = { moves: [...cycle, ...cycle] };
    expect(canClaimDraw(third)).toBe(true);
    expect(automaticOutcome(third)).toBeNull();
    const intended = cycle[3]!;
    expect(canClaimDraw({ moves: [...cycle, ...cycle.slice(0, 3)] }, intended)).toBe(true);
    expect(claimableMoves({ moves: [...cycle, ...cycle.slice(0, 3)] }).map((m) => m.san)).toContain(
      'Ng8',
    );
    expect(automaticOutcome({ moves: Array<Ply[]>(4).fill(cycle).flat() })?.reason).toBe(
      'Repetição quíntupla',
    );
    expect(replay(third).chess.history()).toHaveLength(8);
  });
  it('distingue 50 movimentos reivindicáveis de 75 automáticos', () => {
    const position = (half: number) => ({
      initialFen: `4k3/8/8/8/8/8/8/R3K3 w - - ${half} 80`,
      moves: [],
    });
    expect(canClaimDraw(position(100))).toBe(true);
    expect(automaticOutcome(position(100))).toBeNull();
    expect(canClaimDraw(position(99), { from: 'a1', to: 'a2' })).toBe(true);
    expect(automaticOutcome(position(150))?.reason).toBe('Regra dos 75 movimentos');
  });
  it('identifica mate dos dois lados, afogamento e material insuficiente', () => {
    expect(
      automaticOutcome({ initialFen: '7k/6Q1/6K1/8/8/8/8/8 b - - 150 80', moves: [] }),
    ).toEqual({ winner: 'w', reason: 'Xeque-mate' });
    expect(
      automaticOutcome({ initialFen: '8/8/8/8/8/6k1/6q1/7K w - - 0 1', moves: [] })?.winner,
    ).toBe('b');
    expect(
      automaticOutcome({ initialFen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', moves: [] })?.reason,
    ).toBe('Afogamento');
    expect(
      automaticOutcome({ initialFen: '7k/8/6K1/8/8/8/8/8 w - - 0 1', moves: [] })?.reason,
    ).toBe('Material insuficiente');
  });
});
