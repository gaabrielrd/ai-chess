import { describe, expect, it, vi } from 'vitest';
import {
  createClock,
  remainingTime,
  clockDeadline,
  transitionClock,
  expireClock,
  parseClock,
  formatTime,
  TIME_CONTROLS,
} from '../model/timeControl';
import { newGame, moveGame, offerDraw, answerDraw, resign, claimDraw } from '../model/localGame';

describe('controle de tempo', () => {
  it('cria todos os presets e representa minutos e incremento em segundos', () => {
    expect(newGame('w').clock).toBeNull();
    for (const control of TIME_CONTROLS) {
      const clock = createClock(control.value, 1000);
      if (control.value === 'none') {
        expect(clock).toBeNull();
        continue;
      }
      expect(clock).toEqual({
        preset: control.value,
        active: 'w',
        startedAt: 1000,
        remaining: { w: control.initialMs, b: control.initialMs },
      });
      expect(transitionClock(clock, true, false, 1500)?.remaining.w).toBe(
        control.initialMs - 500 + control.incrementMs,
      );
    }
    expect(() => createClock('bad' as 'none')).toThrow('inválido');
    expect(formatTime(60001)).toBe('1:01');
    expect(formatTime(0)).toBe('0:00');
  });
  it('desconta somente o lado ativo, troca turnos e não acrescenta tempo com relógio regressivo', () => {
    const clock = createClock('2+1', 1000)!;
    expect(remainingTime(clock, 'b', 1100)).toBe(120000);
    expect(remainingTime(clock, 'w', 0)).toBe(120000);
    expect(clockDeadline(clock)).toBe(121000);
    const next = transitionClock(clock, true, false, 2000)!;
    expect(next).toMatchObject({ remaining: { w: 120000, b: 120000 }, active: 'b' });
    expect(transitionClock(next, true, false, 4000)).toMatchObject({
      remaining: { w: 120000, b: 119000 },
      active: 'w',
    });
    expect(transitionClock(clock, false, false, 4000)).toBe(clock);
    const frozen = transitionClock(clock, false, true, 2000)!;
    expect(frozen.active).toBeNull();
    expect(clockDeadline(frozen)).toBeNull();
    expect(transitionClock(frozen, false, false, 999999)).toBe(frozen);
    expect(transitionClock(undefined, true, false, 0)).toBeNull();
  });
  it('derrota no instante exato do prazo precede jogada, empate e desistência', () => {
    const game = { ...newGame('w'), clock: createClock('1+0', 1000) };
    expect(expireClock(game, 60999)).toBe(game);
    for (const change of [
      () => moveGame(game, { from: 'e2', to: 'e4' }, 'human', 61000),
      () => offerDraw(game, 'human', 61000),
      () => resign(game, 61000),
      () => claimDraw(game, undefined, 61000),
      () => answerDraw({ ...game, drawOffer: 'computer' as const }, true, 61000),
    ]) {
      const ended = change();
      expect(ended.outcome).toEqual({ winner: 'b', reason: 'Tempo esgotado' });
      expect(ended.clock).toMatchObject({
        active: null,
        startedAt: 61000,
        remaining: { w: 0, b: 60000 },
      });
      expect(ended.moves).toHaveLength(0);
      expect(ended.drawOffer).toBeNull();
      expect(expireClock(ended, 999999)).toBe(ended);
    }
    const black = { ...game, clock: { ...game.clock!, active: 'b' as const } };
    expect(expireClock(black, 61000).outcome?.winner).toBe('w');
  });
  it('não dá incremento a jogadas inválidas ou negociações e congela mate confirmado antes do prazo', () => {
    const game = { ...newGame('w'), clock: createClock('2+1', 1000) };
    expect(() => moveGame(game, { from: 'e2', to: 'e5' }, 'human', 2000)).toThrow();
    const offered = offerDraw(game, 'human', 2000);
    expect(offered.clock).toEqual(game.clock);
    const declined = answerDraw(offered, false, 3000);
    expect(declined.clock).toEqual(game.clock);
    const accepted = answerDraw(offered, true, 3000);
    expect(accepted.clock).toMatchObject({ active: null, remaining: { w: 118000 } });
    const moved = moveGame(declined, { from: 'e2', to: 'e4' }, 'human', 4000);
    expect(moved.clock).toMatchObject({ active: 'b', remaining: { w: 118000 } });
    const mate = moveGame(
      { ...game, initialFen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1' },
      { from: 'f7', to: 'g7' },
      'human',
      120999,
    );
    expect(mate.outcome?.reason).toBe('Xeque-mate');
    expect(mate.clock?.active).toBeNull();
    expect(expireClock(mate, 999999)).toBe(mate);
  });
  it('recusa relógios externos incompatíveis e aceita legado sem relógio', () => {
    expect(parseClock(undefined, 'w', false)).toBeNull();
    expect(parseClock(null, 'w', false)).toBeNull();
    const clock = createClock('1+0', 1000)!;
    expect(parseClock(clock, 'w', false)).toEqual(clock);
    for (const value of [
      'bad',
      [],
      { ...clock, preset: 'none' },
      { ...clock, remaining: null },
      { ...clock, remaining: { w: -1, b: 10 } },
      { ...clock, startedAt: NaN },
      { ...clock, active: null },
      { ...clock, active: 'b' },
    ]) {
      expect(() => parseClock(value, 'w', false)).toThrow('inválido');
    }
    expect(() => parseClock(clock, 'w', true)).toThrow();
    expect(parseClock({ ...clock, active: null }, 'w', true)?.active).toBeNull();
  });
  it('inicia com brancas mesmo quando o humano escolhe pretas', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1000);
      expect(newGame('b', Math.random, 'medium', '3+2').clock).toEqual(createClock('3+2', 1000));
    } finally {
      vi.useRealTimers();
    }
  });
});
