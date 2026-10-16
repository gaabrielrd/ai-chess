import { expect, it } from 'vitest';
import { parseRemoteGame } from '../model/remoteGame';
import { remoteFixture } from './remoteFixture';

it('lê histórico confirmado, promoção e metadados do modelo', () => {
  const value = remoteFixture({
    revision: 2,
    moves: [
      { from: 'e2', to: 'e4', san: 'e4', source: 'human', at: '2026-10-16T00:00:00Z' },
      {
        from: 'e7',
        to: 'e5',
        san: 'e5',
        source: 'ai',
        at: '2026-10-16T00:00:00Z',
        explanation: 'Centro.',
        model: 'gemini-3.5-flash-lite',
        thinking: 'default',
      },
    ],
  });
  expect(parseRemoteGame(value, value.id, 'alice')).toEqual(value);
  const ended = remoteFixture({
    status: 'finished',
    outcome: { winner: null, reason: 'Empate' },
    ai: { phase: 'error', attempts: 3, error: 'Falha' },
  });
  expect(parseRemoteGame(ended, ended.id, 'alice').outcome?.winner).toBeNull();
  const pending = remoteFixture({
    ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 2000 },
  });
  expect(parseRemoteGame(pending, pending.id, 'alice').ai.phase).toBe('thinking');
});

it('recusa outra conta, dados incompatíveis, movimento ilegal e metadados adulterados', () => {
  const base = remoteFixture();
  for (const value of [
    null,
    [],
    { ...base, ownerUid: 'bob' },
    { ...base, version: 2 },
    { ...base, human: 'x' },
    { ...base, revision: -1 },
    { ...base, moves: {} },
    { ...base, model: 'outro' },
    { ...base, thinking: 'unsupported' },
    { ...base, model: 'gemini-4-argon', thinking: 'minimal' },
    { ...base, settingsRevision: -1 },
    { ...base, createdAt: 'invalid' },
    { ...base, message: 'x'.repeat(501) },
    { ...base, outcome: { winner: 'x', reason: '??' } },
    { ...base, status: 'finished' },
    { ...base, ai: { phase: 'thinking', attempts: 1 } },
    { ...base, ai: { phase: 'idle', attempts: 4 } },
    {
      ...base,
      ai: {
        phase: 'thinking',
        attempts: 1,
        leaseUntil: 1000,
        model: 'gemini-4-argon',
        thinking: 'minimal',
      },
    },
    { ...base, drawOffer: 'x' },
    { ...base, computerOfferedAt: -1 },
    { ...base, moves: [{ from: 'e2', to: 'e5', san: 'e5', source: 'human' }] },
    { ...base, moves: [{ from: 'e2', to: 'e4', san: 'e4', source: 'ai' }] },
  ])
    expect(() => parseRemoteGame(value, base.id, 'alice')).toThrow();
  expect(() =>
    parseRemoteGame(
      remoteFixture({
        human: 'b',
        moves: [
          { from: 'e2', to: 'e4', san: 'e4', source: 'ai', at: base.createdAt, model: 'outro' },
        ],
      }),
      base.id,
      'alice',
    ),
  ).toThrow();
});

it('retoma configuração nova preservando metadados históricos e migra revisão ausente', () => {
  const old = remoteFixture({ settingsRevision: undefined });
  expect(parseRemoteGame(old, old.id, old.ownerUid).settingsRevision).toBe(0);
  const game = remoteFixture({
    human: 'b',
    model: 'gemini-4-argon',
    thinking: 'high',
    settingsRevision: 2,
    moves: [
      {
        from: 'e2',
        to: 'e4',
        san: 'e4',
        source: 'ai',
        at: old.createdAt,
        model: old.model,
        thinking: old.thinking,
        explanation: 'Centro.',
      },
    ],
    ai: {
      phase: 'thinking',
      attempts: 1,
      leaseUntil: Date.now() + 1000,
      model: 'gemini-3.8-flash',
      thinking: 'low',
    },
  });
  const restored = parseRemoteGame(game, game.id, game.ownerUid);
  expect(restored.model).toBe('gemini-4-argon');
  expect(restored.moves[0]?.model).toBe(old.model);
  expect(restored.ai.thinking).toBe('low');
});

it('valida relógio remoto e normaliza partidas antigas sem controle de tempo', () => {
  const value = remoteFixture();
  const legacy = { ...value };
  delete legacy.clock;
  expect(parseRemoteGame(legacy, value.id, 'alice').clock).toBeNull();
  const clock = { preset: '1+0', remaining: { w: 60000, b: 60000 }, active: 'w', startedAt: 1000 };
  expect(parseRemoteGame({ ...value, clock }, value.id, 'alice').clock).toEqual(clock);
  expect(() =>
    parseRemoteGame({ ...value, clock: { ...clock, active: 'b' } }, value.id, 'alice'),
  ).toThrow('Relógio');
});
