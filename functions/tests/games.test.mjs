import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGameService } from '../src/games.mjs';
import { appendMove, canClaim } from '../src/gameRules.mjs';

const id = 'game-012345678901234567890';
const commandId = 'command-012345678901234567890';
function setup(
  generate = async ({ schema }) =>
    JSON.stringify({
      move: schema.properties.move.enum[0],
      offerDraw: false,
      explanation: 'Controla uma casa.',
    }),
  options = {},
) {
  let game = null;
  let clock = 1000000;
  let queue = Promise.resolve();
  const service = createGameService({
    authorize: async () => ({ uid: 'alice', email: 'alice@example.com' }),
    generate,
    ...options,
    now: () => clock,
    store: {
      transact: async (_actor, _id, change) => {
        const result = queue.then(() => {
          const result = change(structuredClone(game));
          if (Object.hasOwn(result, 'write')) game = structuredClone(result.write);
          return result.value;
        });
        queue = result.catch(() => {});
        return result;
      },
    },
  });
  return {
    run: (action, values = {}) =>
      service({
        data: {
          action,
          id,
          ...(action !== 'create' ? { revision: game?.revision ?? 0 } : {}),
          ...(!['advance', 'create', 'reconcile'].includes(action) ? { commandId } : {}),
          ...values,
        },
      }),
    get game() {
      return structuredClone(game);
    },
    tick: (time) => {
      clock += time;
    },
  };
}

test('cria idempotentemente e salva somente movimentos confirmados, com metadados da IA', async () => {
  const app = setup();
  await app.run('create', { color: 'w' });
  await app.run('create', { color: 'b' });
  assert.equal(app.game.human, 'w');
  await app.run('move', { move: { from: 'e2', to: 'e4' } });
  await app.run('advance');
  assert.equal(app.game.moves.length, 2);
  assert.equal(app.game.revision, 2);
  assert.equal(app.game.moves[1].model, 'gemini-3.5-flash-lite');
  assert.equal(app.game.moves[1].thinking, 'default');
  assert.equal(app.game.moves[1].source, 'ai');
  await app.run('move', { revision: 0, move: { from: 'e2', to: 'e4' } });
  assert.equal(app.game.moves.length, 2);
});

test('pretas e aleatório são aceitos; fora de turno, ilegal e revisão antiga são negados', async () => {
  const app = setup();
  await app.run('create', { color: 'b' });
  await assert.rejects(app.run('move', { move: { from: 'e2', to: 'e4' } }), {
    code: 'failed-precondition',
  });
  await app.run('advance');
  await assert.rejects(
    app.run('move', { commandId: commandId + '2', revision: 0, move: { from: 'e7', to: 'e5' } }),
    { code: 'aborted' },
  );
  await assert.rejects(app.run('move', { move: { from: 'e7', to: 'e4' } }), {
    code: 'failed-precondition',
  });
  assert.equal(app.game.moves.length, 1);
  const random = setup();
  await random.run('create', { color: 'random' });
  assert.ok(['w', 'b'].includes(random.game.human));
});

test('três respostas inválidas preservam posição e permitem novo ciclo explícito', async () => {
  let calls = 0;
  const app = setup(async () => {
    calls++;
    return calls <= 3
      ? 'inválido'
      : JSON.stringify({ move: 'e7e5', offerDraw: false, explanation: 'Centro.' });
  });
  await app.run('create', { color: 'w' });
  await app.run('move', { move: { from: 'e2', to: 'e4' } });
  await app.run('advance');
  assert.equal(calls, 3);
  assert.equal(app.game.moves.length, 1);
  assert.equal(app.game.ai.phase, 'error');
  assert.equal(app.game.ai.attempts, 3);
  await app.run('advance');
  assert.equal(app.game.moves.length, 2);
  assert.equal(calls, 4);
});

test('jogada ilegal consome tentativa; modelo indisponível não é substituído ou repetido', async () => {
  let calls = 0;
  const app = setup(async () => {
    calls++;
    return JSON.stringify({ move: 'e2e5', offerDraw: false, explanation: 'Ilegal.' });
  });
  await app.run('create', { color: 'b' });
  await app.run('advance');
  assert.equal(calls, 3);
  assert.equal(app.game.moves.length, 0);
  const unavailable = setup(async () => {
    throw { status: 404 };
  });
  await unavailable.run('create', { color: 'b' });
  await unavailable.run('advance');
  assert.equal(unavailable.game.ai.attempts, 1);
  assert.match(unavailable.game.ai.error, /Nenhum outro modelo/);
});

test('duas chamadas concorrentes reservam somente um turno', async () => {
  let release;
  let started;
  let calls = 0;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  const app = setup(() => {
    calls++;
    started();
    return new Promise((resolve) => {
      release = resolve;
    });
  });
  await app.run('create', { color: 'b' });
  const first = app.run('advance');
  await ready;
  assert.equal((await app.run('advance')).busy, true);
  release(JSON.stringify({ move: 'e2e4', offerDraw: false, explanation: 'Centro.' }));
  await first;
  assert.equal(calls, 1);
  assert.equal(app.game.moves.length, 1);
  await app.run('advance', { revision: 0 });
  assert.equal(calls, 1);
  assert.equal(app.game.moves.length, 1);
});

test('resposta atrasada após desistência ou expiração não altera a posição', async () => {
  for (const mode of ['resign', 'expired', 'delete']) {
    const expired = mode === 'expired';
    let release;
    let started;
    const ready = new Promise((resolve) => {
      started = resolve;
    });
    let calls = 0;
    const app = setup(() => {
      calls++;
      if (calls > 1)
        return JSON.stringify({ move: 'd2d4', offerDraw: false, explanation: 'Centro.' });
      started();
      return new Promise((resolve) => {
        release = resolve;
      });
    });
    await app.run('create', { color: 'b' });
    const first = app.run('advance');
    await ready;
    if (expired) {
      app.tick(270001);
      await app.run('advance');
    } else await app.run(mode);
    release(JSON.stringify({ move: 'e2e4', offerDraw: false, explanation: 'Centro.' }));
    await assert.rejects(first, { code: mode === 'delete' ? 'not-found' : 'aborted' });
    if (mode === 'delete') {
      assert.equal(app.game, null);
      continue;
    }
    assert.equal(app.game.moves.length, expired ? 1 : 0);
    if (expired) assert.equal(app.game.moves[0].san, 'd4');
  }
});

test('empate oferecido pelo humano preserva turno quando recusado, e encerra quando aceito', async () => {
  for (const accept of [false, true]) {
    const app = setup(async () => JSON.stringify({ accept, explanation: 'Decisão de empate.' }));
    await app.run('create', { color: 'w' });
    await app.run('offerDraw');
    await app.run('advance');
    assert.equal(app.game.moves.length, 0);
    assert.equal(app.game.drawOffer, null);
    assert.equal(app.game.status, accept ? 'finished' : 'active');
  }
});

test('IA pode oferecer empate sem mover e o humano pode responder', async () => {
  const app = setup(async () =>
    JSON.stringify({ move: 'e2e4', offerDraw: true, explanation: 'Proponho empate.' }),
  );
  await app.run('create', { color: 'b' });
  await app.run('advance');
  assert.equal(app.game.moves.length, 0);
  assert.equal(app.game.drawOffer, 'computer');
  await app.run('answerDraw', { accept: false });
  assert.equal(app.game.drawOffer, null);
  assert.equal(app.game.computerOfferedAt, 0);
});

test('mate, promoção, roque, en passant e repetição são validados no servidor', () => {
  function replay(moves) {
    let game = { human: 'w', moves: [], outcome: null, drawOffer: null };
    for (const uci of moves)
      game = appendMove(
        game,
        { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) },
        game.moves.length % 2 ? 'ai' : 'human',
        '2026-10-16T00:00:00Z',
        'Teste.',
      );
    return game;
  }
  assert.equal(replay(['f2f3', 'e7e5', 'g2g4', 'd8h4']).outcome.reason, 'Xeque-mate');
  assert.equal(replay(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6']).moves.at(-1).san, 'exd6');
  assert.equal(
    replay(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1']).moves.at(-1).san,
    'O-O',
  );
  assert.match(
    replay(['a2a4', 'h7h5', 'a4a5', 'h5h4', 'a5a6', 'h4h3', 'a6b7', 'h3g2', 'b7a8q']).moves.at(-1)
      .san,
    /=Q/,
  );
  const repetition = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(canClaim(replay([...repetition, ...repetition])), true);
  assert.equal(replay(Array(4).fill(repetition).flat()).outcome.reason, 'Repetição quíntupla');
});

test('campos arbitrários são negados e exclusão é idempotente', async () => {
  const app = setup();
  await assert.rejects(app.run('create', { color: 'w', ownerUid: 'other' }), {
    code: 'invalid-argument',
  });
  await app.run('create', { color: 'w' });
  await assert.rejects(app.run('advance', { model: 'other' }), { code: 'invalid-argument' });
  await app.run('delete');
  await app.run('delete');
  assert.equal(app.game, null);
});

test('bloqueia combinações não validadas e rejeita nível incompatível antes de gerar', async () => {
  const app = setup();
  await assert.rejects(
    app.run('create', { color: 'w', model: 'gemini-3.8-flash', thinking: 'low' }),
    { code: 'failed-precondition' },
  );
  await assert.rejects(
    app.run('create', { color: 'w', model: 'gemini-4-argon', thinking: 'minimal' }),
    { code: 'invalid-argument' },
  );
  await app.run('create', { color: 'w' });
  await assert.rejects(
    app.run('configure', { settingsRevision: 0, model: 'gemini-4-argon', thinking: 'high' }),
    { code: 'failed-precondition' },
  );
  assert.equal(app.game.model, 'gemini-3.5-flash-lite');
});

test('configuração tem revisão própria, persiste e recusa concorrência sem mover peças', async () => {
  const app = setup(undefined, { checkConfiguration: async () => {} });
  await app.run('create', { color: 'w', model: 'gemini-3.8-flash', thinking: 'medium' });
  await app.run('configure', { settingsRevision: 0, model: 'gemini-4-argon', thinking: 'high' });
  assert.equal(app.game.revision, 0);
  assert.equal(app.game.settingsRevision, 1);
  assert.equal(app.game.moves.length, 0);
  assert.equal(app.game.model, 'gemini-4-argon');
  await assert.rejects(
    app.run('configure', {
      commandId: commandId + '2',
      settingsRevision: 0,
      model: 'gemini-3.8-flash',
      thinking: 'low',
    }),
    { code: 'aborted' },
  );
  await app.run('configure', { settingsRevision: 0, model: 'gemini-4-argon', thinking: 'high' });
  assert.equal(app.game.settingsRevision, 1);
});

test('troca durante geração vale na próxima chamada e preserva a configuração de cada lance', async () => {
  let release, started;
  const calls = [];
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  const app = setup(
    (config) => {
      calls.push({ model: config.model, thinking: config.thinking });
      if (calls.length === 1) {
        started();
        return new Promise((resolve) => {
          release = resolve;
        });
      }
      return Promise.resolve(
        JSON.stringify({ move: 'g1f3', offerDraw: false, explanation: 'Desenvolve.' }),
      );
    },
    { checkConfiguration: async () => {} },
  );
  await app.run('create', { color: 'b' });
  const first = app.run('advance');
  await ready;
  const lease = app.game.ai.token;
  await app.run('configure', { settingsRevision: 0, model: 'gemini-4-argon', thinking: 'high' });
  assert.equal(app.game.ai.token, lease);
  assert.equal(app.game.ai.model, 'gemini-3.5-flash-lite');
  assert.equal(app.game.revision, 0);
  release(JSON.stringify({ move: 'e2e4', offerDraw: false, explanation: 'Centro.' }));
  await first;
  assert.equal(app.game.model, 'gemini-4-argon');
  assert.equal(app.game.thinking, 'high');
  assert.equal(app.game.settingsRevision, 1);
  assert.equal(app.game.commands.includes(commandId), true);
  assert.equal(app.game.moves[0].model, 'gemini-3.5-flash-lite');
  assert.equal(app.game.moves[0].thinking, 'default');
  await app.run('move', { commandId: commandId + '2', move: { from: 'e7', to: 'e5' } });
  await app.run('advance');
  assert.equal(app.game.moves[2].model, 'gemini-4-argon');
  assert.equal(app.game.moves[2].thinking, 'high');
  assert.deepEqual(calls, [
    { model: 'gemini-3.5-flash-lite', thinking: 'default' },
    { model: 'gemini-4-argon', thinking: 'high' },
  ]);
});

test('catálogos de tempo e cálculos do navegador e backend concordam', async () => {
  const server = await import('../src/timeControl.mjs');
  const client = await import('../../src/features/games/model/timeControl.ts');
  assert.deepEqual(server.TIME_CONTROLS, client.TIME_CONTROLS);
  for (const preset of server.TIME_CONTROLS) {
    const initial = server.createClock(preset.value, 1000);
    assert.deepEqual(initial, client.createClock(preset.value, 1000));
    for (const moved of [false, true])
      for (const ended of [false, true]) {
        assert.deepEqual(
          server.transitionClock(initial, moved, ended, 2000),
          client.transitionClock(initial, moved, ended, 2000),
        );
      }
  }
});

test('presets criam saldos no servidor; campos forjados e mudanças de controle são recusados', async () => {
  const { TIME_CONTROLS } = await import('../src/timeControl.mjs');
  for (const control of TIME_CONTROLS) {
    const app = setup();
    await app.run('create', { color: 'b', timeControl: control.value });
    assert.equal(app.game.clock?.preset ?? 'none', control.value);
    if (app.game.clock) {
      assert.deepEqual(app.game.clock.remaining, { w: control.initialMs, b: control.initialMs });
      assert.equal(app.game.clock.active, 'w');
      assert.equal(app.game.clock.startedAt, 1000000);
    }
    await assert.rejects(app.run('configure', { settingsRevision: 0, timeControl: '1+0' }), {
      code: 'invalid-argument',
    });
  }
  for (const forged of [
    { timeControl: 'other' },
    { clock: { remaining: { w: 9999999 } } },
    { timeControl: null },
    { serverNow: 0 },
  ]) {
    await assert.rejects(setup().run('create', { color: 'w', ...forged }), {
      code: 'invalid-argument',
    });
  }
});

test('tempo do servidor decide jogada e incremento exatamente uma vez, apesar de duplicação', async () => {
  const app = setup(async () =>
    JSON.stringify({ move: 'e7e5', offerDraw: false, explanation: 'Centro.' }),
  );
  await app.run('create', { color: 'w', timeControl: '3+2' });
  app.tick(1000);
  await app.run('move', { move: { from: 'e2', to: 'e4' } });
  assert.deepEqual(app.game.clock.remaining, { w: 181000, b: 180000 });
  assert.equal(app.game.clock.active, 'b');
  app.tick(2000);
  await app.run('move', { move: { from: 'e2', to: 'e4' }, revision: 0 });
  assert.deepEqual(app.game.clock.remaining, { w: 181000, b: 180000 });
  await Promise.all([app.run('advance'), app.run('advance')]);
  assert.deepEqual(app.game.clock.remaining, { w: 181000, b: 180000 });
  assert.equal(app.game.clock.active, 'w');
  assert.equal(app.game.moves.length, 2);
});

test('perda por tempo precede movimento, empate, configuração e desistência no prazo', async () => {
  for (const action of [
    'move',
    'resign',
    'offerDraw',
    'answerDraw',
    'claim',
    'configure',
    'reconcile',
    'advance',
  ]) {
    const app = setup();
    await app.run('create', { color: 'w', timeControl: '1+0' });
    app.tick(60000);
    await app.run(action, {
      ...(action === 'move' ? { move: { from: 'e2', to: 'e4' } } : {}),
      ...(action === 'answerDraw' ? { accept: true } : {}),
      ...(action === 'configure' ? { settingsRevision: 0 } : {}),
    });
    assert.deepEqual(app.game.outcome, { winner: 'b', reason: 'Tempo esgotado' });
    assert.equal(app.game.status, 'finished');
    assert.equal(app.game.moves.length, 0);
    assert.equal(app.game.clock.active, null);
    assert.equal(app.game.clock.remaining.w, 0);
    const finished = app.game;
    app.tick(10000);
    await app.run('reconcile');
    assert.deepEqual(app.game, finished);
  }
});

test('IA perde por tempo durante geração; resposta tardia e retries não mudam resultado', async () => {
  let release, started;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  let calls = 0;
  const app = setup(() => {
    calls++;
    started();
    return new Promise((resolve) => {
      release = resolve;
    });
  });
  await app.run('create', { color: 'b', timeControl: '1+0' });
  const thinking = app.run('advance');
  await ready;
  app.tick(60001);
  await Promise.all([app.run('reconcile'), app.run('reconcile')]);
  const ended = app.game;
  assert.equal(ended.revision, 1);
  assert.deepEqual(ended.outcome, { winner: 'b', reason: 'Tempo esgotado' });
  release(JSON.stringify({ move: 'e2e4', offerDraw: false, explanation: 'Centro.' }));
  await thinking;
  await app.run('advance');
  assert.deepEqual(app.game, ended);
  assert.equal(calls, 1);
});

test('expiração é verificada mesmo sem cliente e ao receber geração inválida ou falha', async () => {
  for (const response of ['valid', 'invalid', 'failure']) {
    const app = setup(async () => {
      app.tick(60000);
      if (response === 'failure') throw new Error('Rede');
      return response === 'valid'
        ? JSON.stringify({ move: 'e2e4', offerDraw: false, explanation: 'Centro.' })
        : 'invalid';
    });
    await app.run('create', { color: 'b', timeControl: '1+0' });
    await app.run('advance');
    assert.equal(app.game.outcome.reason, 'Tempo esgotado');
    assert.equal(app.game.moves.length, 0);
  }
});

test('propostas e recusas não transferem ou reiniciam relógio e encerramentos congelam saldos', async () => {
  const app = setup(async () => JSON.stringify({ accept: false, explanation: 'Continuar.' }));
  await app.run('create', { color: 'w', timeControl: '2+1' });
  const initial = app.game.clock;
  app.tick(1000);
  await app.run('offerDraw');
  assert.deepEqual(app.game.clock, initial);
  app.tick(2000);
  await app.run('advance');
  assert.deepEqual(app.game.clock, initial);
  app.tick(1000);
  await app.run('resign', { commandId: commandId + 'resign' });
  assert.equal(app.game.clock.active, null);
  assert.equal(app.game.clock.remaining.w, 116000);
});
