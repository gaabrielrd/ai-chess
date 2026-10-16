import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalog, configuration, configurationKey, requireValidated } from '../src/models.mjs';
import { createProbe, WEB_APP_ID } from '../src/probe.mjs';
import { geminiGenerate } from '../src/gemini.mjs';
import { AI_MODELS } from '../../src/features/ai-player/model/aiConfiguration.ts';

const request = {
  auth: { uid: 'alice', token: { firebase: { sign_in_provider: 'google.com' } } },
  app: { appId: WEB_APP_ID },
};
const access = {
  getUser: async () => ({
    email: 'alice@example.com',
    emailVerified: true,
    disabled: false,
    providerData: [{ providerId: 'google.com' }],
  }),
  isApproved: async () => true,
};

test('catálogos público e servidor concordam e só o padrão legado inicia liberado', () => {
  const pairs = AI_MODELS.flatMap(({ model, levels }) =>
    levels.map((thinking) => ({ model, thinking })),
  );
  assert.deepEqual(
    catalog().map(({ model, thinking }) => ({ model, thinking })),
    pairs,
  );
  assert.equal(catalog().filter((item) => item.available).length, 1);
  for (const pair of pairs) assert.deepEqual(configuration(pair.model, pair.thinking), pair);
  for (const [model, thinking] of [
    ['gemini-3.8-flash', 'minimal'],
    ['gemini-4-argon', 'minimal'],
    ['other', 'high'],
    ['gemini-3.5-flash-lite', 'off'],
  ])
    assert.throws(() => configuration(model, thinking), { code: 'invalid-argument' });
});

test('cada combinação exige sua própria evidência válida; não basta enviar available ou approved', () => {
  const pair = { model: 'gemini-4-argon', thinking: 'high' };
  for (const receipt of [
    { available: true },
    { version: 1, ...pair, validatedAt: 'invalid' },
    { version: 1, ...pair, thinking: 'low', validatedAt: new Date().toISOString() },
  ])
    assert.throws(() => requireValidated({ [configurationKey(pair)]: receipt }, pair), {
      code: 'failed-precondition',
    });
  const receipts = {
    [configurationKey(pair)]: { ...pair, version: 1, validatedAt: new Date().toISOString() },
  };
  requireValidated(receipts, pair);
  assert.throws(() => requireValidated(receipts, { ...pair, thinking: 'medium' }), {
    code: 'failed-precondition',
  });
});

test('probe valida todas as 13 combinações do contrato sem substituir parâmetros e só grava após legalidade', async () => {
  const saved = [];
  for (const { model, thinking } of catalog()) {
    const run = createProbe({
      ...access,
      models: {
        save: async (_actor, config) => {
          saved.push(config);
        },
      },
      generate: (config) => {
        assert.equal(config.model, model);
        assert.equal(config.thinking, thinking);
        return Promise.resolve(JSON.stringify({ move: 'e2e4', explanation: 'Centro.' }));
      },
    });
    const result = await run({ ...request, data: { model, thinking } });
    assert.equal(result.model, model);
    assert.equal(result.thinking, thinking);
  }
  assert.equal(saved.length, 13);
  const denied = createProbe({
    ...access,
    models: {
      save: async () => {
        throw new Error('Não deveria gravar');
      },
    },
    generate: async () => 'bad',
  });
  await assert.rejects(
    denied({ ...request, data: { model: 'gemini-4-argon', thinking: 'high' } }),
    { code: 'unavailable' },
  );
});

test('catálogo não chama Gemini e recusa payload extra; erro 400 não valida combinação', async () => {
  let calls = 0;
  const run = createProbe({
    ...access,
    models: {
      list: async () => catalog(),
      save: async () => {
        throw new Error('Não deveria gravar');
      },
    },
    generate: async () => {
      calls++;
      throw { status: 400 };
    },
  });
  assert.equal((await run({ ...request, data: { action: 'catalog' } })).configurations.length, 13);
  assert.equal(calls, 0);
  await assert.rejects(run({ ...request, data: { action: 'catalog', model: 'gemini-4-argon' } }), {
    code: 'invalid-argument',
  });
  await assert.rejects(run({ ...request, data: { model: 'gemini-4-argon', thinking: 'high' } }), {
    code: 'failed-precondition',
  });
  assert.equal(calls, 1);
});

test('SDK recebe modelo exato e thinkingLevel somente quando explícito, sem pensamentos nem retry oculto', async () => {
  for (const config of catalog()) {
    let sent;
    const client = {
      models: {
        generateContent: async (value) => {
          sent = value;
          return { text: 'resposta' };
        },
      },
    };
    assert.equal(
      await geminiGenerate('unused', { ...config, prompt: 'posição', schema: {} }, client),
      'resposta',
    );
    assert.equal(sent.model, config.model);
    assert.equal(
      sent.config.thinkingConfig.thinkingLevel,
      config.thinking === 'default' ? undefined : config.thinking.toUpperCase(),
    );
    assert.equal(sent.config.thinkingConfig.includeThoughts, false);
    assert.equal(sent.config.httpOptions.retryOptions.attempts, 1);
  }
});
