import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProbe, openingPrompt, parseOpening, WEB_APP_ID } from '../src/probe.mjs';

const response = JSON.stringify({ move: 'e2e4', explanation: 'Ocupa o centro e libera o bispo.' });
const identity = {
  email: 'Alice@Example.com',
  emailVerified: true,
  disabled: false,
  providerData: [{ providerId: 'google.com' }],
};
const request = {
  auth: { uid: 'alice', token: { firebase: { sign_in_provider: 'google.com' } } },
  app: { appId: WEB_APP_ID },
  data: {},
};

function setup(overrides = {}) {
  const emails = [];
  let calls = 0;
  return {
    emails,
    get calls() {
      return calls;
    },
    run: createProbe({
      getUser: async () => identity,
      isApproved: async (email) => {
        emails.push(email);
        return true;
      },
      generate: async () => {
        calls++;
        return response;
      },
      ...overrides,
    }),
  };
}

test('teste autorizado devolve uma abertura legal com explicação e revalida aprovação', async () => {
  const service = setup();
  assert.deepEqual(await service.run(request), {
    move: { from: 'e2', to: 'e4' },
    san: 'e4',
    explanation: 'Ocupa o centro e libera o bispo.',
    model: 'gemini-3.5-flash-lite',
    thinking: 'default',
  });
  assert.equal(service.calls, 1);
  assert.deepEqual(service.emails, ['alice@example.com', 'alice@example.com']);
  assert.equal(openingPrompt().legal.length, 20);
});

test('chamadas diretas sem login, App Check ou aprovação não chamam o modelo', async () => {
  for (const value of [
    { ...request, auth: null },
    { ...request, app: null },
    { ...request, app: { appId: 'another-app' } },
  ]) {
    const service = setup();
    await assert.rejects(service.run(value), (error) =>
      ['unauthenticated', 'permission-denied'].includes(error.code),
    );
    assert.equal(service.calls, 0);
  }
  const service = setup({ isApproved: async () => false });
  await assert.rejects(service.run(request), { code: 'permission-denied' });
  assert.equal(service.calls, 0);
});

test('contas desativadas, sem e-mail verificado ou sem Google são negadas', async () => {
  const wrongProvider = setup();
  await assert.rejects(
    wrongProvider.run({
      ...request,
      auth: { uid: 'alice', token: { firebase: { sign_in_provider: 'password' } } },
    }),
    { code: 'permission-denied' },
  );
  assert.equal(wrongProvider.calls, 0);
  for (const user of [
    { ...identity, disabled: true },
    { ...identity, emailVerified: false },
    { ...identity, email: null },
    { ...identity, providerData: [] },
  ]) {
    const service = setup({ getUser: async () => user });
    await assert.rejects(service.run(request), { code: 'permission-denied' });
    assert.equal(service.calls, 0);
  }
});

test('não aceita prompt livre nem modelo arbitrário na chamada direta', async () => {
  for (const data of [null, [], { prompt: 'oi' }, { model: 'other' }, { approved: true }]) {
    const service = setup();
    await assert.rejects(service.run({ ...request, data }), { code: 'invalid-argument' });
    assert.equal(service.calls, 0);
  }
});

test('revogação, desativação ou mudança de e-mail durante geração bloqueia a resposta', async () => {
  let checks = 0;
  const revoked = setup({ isApproved: async () => ++checks === 1 });
  await assert.rejects(revoked.run(request), { code: 'permission-denied' });
  for (const changed of [
    { ...identity, disabled: true },
    { ...identity, email: 'other@example.com' },
  ]) {
    let reads = 0;
    const service = setup({ getUser: async () => (++reads === 1 ? identity : changed) });
    await assert.rejects(service.run(request), { code: 'permission-denied' });
  }
});

test('resposta malformada, jogada ilegal e explicação inválida nunca são aceitas', () => {
  for (const text of [
    'texto',
    'null',
    '[]',
    JSON.stringify({ move: 'e2e5', explanation: 'oi' }),
    JSON.stringify({ move: 'e7e5', explanation: 'oi' }),
    JSON.stringify({ move: 'e2e4', explanation: '' }),
    JSON.stringify({ move: 'e2e4', explanation: 'a'.repeat(401) }),
    JSON.stringify({ move: 'e2e4', explanation: 'oi', thoughts: 'interno' }),
    'a'.repeat(8193),
  ]) {
    assert.throws(() => parseOpening(text));
  }
});

test('falha e modelo indisponível não causam retry ou substituição silenciosa', async () => {
  for (const [status, code] of [
    [403, 'failed-precondition'],
    [404, 'failed-precondition'],
    [429, 'resource-exhausted'],
    [500, 'unavailable'],
  ]) {
    let calls = 0;
    const service = setup({
      generate: async () => {
        calls++;
        throw { status };
      },
    });
    await assert.rejects(service.run(request), { code });
    assert.equal(calls, 1);
  }
  await assert.rejects(setup({ generate: async () => 'bad-json' }).run(request), {
    code: 'unavailable',
  });
});
