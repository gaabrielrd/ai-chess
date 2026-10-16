import { describe, expect, it } from 'vitest';
import {
  answerDraw,
  claimDraw,
  computerCanClaim,
  moveGame,
  newGame,
  offerDraw,
  resign,
} from '../model/localGame';

describe('partida local', () => {
  it('cria as três opções de cor', () => {
    expect(newGame('w').human).toBe('w');
    expect(newGame('b').human).toBe('b');
    expect(newGame('random', () => 0).human).toBe('w');
    expect(newGame('random', () => 0.99).human).toBe('b');
  });
  it('valida turnos e registra movimentos com origem e horário', () => {
    const game = newGame('w');
    expect(() => moveGame(game, { from: 'e2', to: 'e4' }, 'random')).toThrow('Aguarde');
    const next = moveGame(game, { from: 'e2', to: 'e4' }, 'human');
    expect(game.moves).toHaveLength(0);
    expect(next.moves[0]).toMatchObject({ san: 'e4', source: 'human' });
    expect(() => moveGame(next, { from: 'e7', to: 'e5' }, 'human')).toThrow();
    const reply = moveGame(next, { from: 'e7', to: 'e5' }, 'random');
    expect(reply.message).toContain('Nenhuma IA');
    expect(reply.lastMoveAt).toBe(reply.moves[1]?.at);
  });
  it('negocia empate sem consumir turno e bloqueia movimentos durante proposta', () => {
    const game = newGame('w');
    expect(() => offerDraw(game, 'computer')).toThrow('na sua vez');
    expect(() => answerDraw(game, true)).toThrow('Não há proposta');
    const offered = offerDraw(game, 'human');
    expect(() => offerDraw(offered, 'human')).toThrow('Já existe');
    expect(() => moveGame(offered, { from: 'e2', to: 'e4' }, 'human')).toThrow('Responda');
    const declined = answerDraw(offered, false);
    expect(declined.outcome).toBeNull();
    expect(moveGame(declined, { from: 'e2', to: 'e4' }, 'human').moves).toHaveLength(1);
    expect(answerDraw(offered, true).outcome).toEqual({ winner: null, reason: 'Empate acordado' });
    const computerOffer = offerDraw(newGame('b'), 'computer');
    expect(computerOffer.computerOfferedAt).toBe(0);
    expect(computerOffer.message).toContain('aleatória');
  });
  it('encerra por desistência sem permitir novas ações', () => {
    expect(resign(newGame('b')).outcome?.winner).toBe('w');
    const ended = resign(newGame('w'));
    expect(ended.outcome?.winner).toBe('b');
    expect(() => resign(ended)).toThrow('terminou');
    expect(() => offerDraw(ended, 'human')).toThrow();
    expect(() => answerDraw(ended, true)).toThrow();
    expect(() => claimDraw(ended)).toThrow();
    expect(() => moveGame(ended, { from: 'e2', to: 'e4' }, 'human')).toThrow();
  });
  it('reivindica empate somente quando permitido', () => {
    const game = newGame('w');
    expect(() => claimDraw(game)).toThrow('Não é possível');
    const claimable = { ...game, initialFen: '4k3/8/8/8/8/8/8/R3K3 w - - 100 80' };
    expect(claimDraw(claimable).outcome?.winner).toBeNull();
    expect(computerCanClaim(claimable)).toBeUndefined();
    const intended = { ...claimable, initialFen: '4k3/8/8/8/8/8/8/R3K3 w - - 99 80' };
    const move = computerCanClaim(intended);
    expect(move).toBeDefined();
    expect(claimDraw(intended, move).outcome?.reason).toBe('Empate reivindicado');
    expect(() => claimDraw(offerDraw(claimable, 'human'))).toThrow();
  });
});
