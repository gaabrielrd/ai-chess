import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ call: vi.fn(), getFunctions: vi.fn(() => 'functions') }));
vi.mock('@/shared/services/firebaseClient', () => ({
  firebaseClient: () => ({ auth: { app: 'app' } }),
}));
vi.mock('firebase/functions', () => ({
  getFunctions: mocks.getFunctions,
  httpsCallable: () => mocks.call,
}));
import { aiProbeError, testAiConnection } from '../services/backendProbe';
beforeEach(() => vi.clearAllMocks());

it('envia somente o teste fixo ao backend e aceita abertura legal', async () => {
  mocks.call.mockResolvedValue({
    data: {
      model: 'gemini-3.5-flash-lite',
      move: { from: 'e2', to: 'e4' },
      san: 'e4',
      explanation: 'Controla o centro.',
    },
  });
  expect(await testAiConnection()).toEqual({
    model: 'gemini-3.5-flash-lite',
    san: 'e4',
    explanation: 'Controla o centro.',
  });
  expect(mocks.getFunctions).toHaveBeenCalledWith('app', 'us-central1');
  expect(mocks.call).toHaveBeenCalledWith({});
});

it('recusa resultado incompatível antes de mostrar sucesso', async () => {
  const valid = {
    model: 'gemini-3.5-flash-lite',
    move: { from: 'e2', to: 'e4' },
    san: 'e4',
    explanation: 'Centro.',
  };
  for (const data of [
    null,
    { ...valid, model: 'another' },
    { ...valid, move: { from: 'e2', to: 'e5' } },
    { ...valid, san: 'e5' },
    { ...valid, explanation: '' },
    { ...valid, explanation: 'x'.repeat(401) },
  ]) {
    mocks.call.mockResolvedValue({ data });
    await expect(testAiConnection()).rejects.toThrow('Resposta de teste inválida');
  }
});

it('explica erros sem revelar mensagens internas nem fazer fallback', () => {
  for (const [code, message] of [
    ['unauthenticated', 'sessão'],
    ['permission-denied', 'negado'],
    ['not-found', 'Publique'],
    ['failed-precondition', 'Nenhum outro modelo'],
    ['resource-exhausted', 'Limite'],
  ])
    expect(aiProbeError({ code: `functions/${code}`, message: 'segredo' })).toContain(message);
  expect(aiProbeError(new Error('segredo'))).not.toContain('segredo');
});
