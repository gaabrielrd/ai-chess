import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ call: vi.fn(), getFunctions: vi.fn(() => 'functions') }));
vi.mock('@/shared/services/firebaseClient', () => ({
  firebaseClient: () => ({ auth: { app: 'app' } }),
}));
vi.mock('firebase/functions', () => ({
  getFunctions: mocks.getFunctions,
  httpsCallable: () => mocks.call,
}));
import { aiProbeError, loadAiCatalog } from '../services/backendProbe';
import { INITIAL_CAPABILITIES } from '../model/aiConfiguration';
beforeEach(() => vi.clearAllMocks());
it('consulta o catálogo sem enviar prompts nem solicitar geração', async () => {
  mocks.call.mockResolvedValue({ data: { configurations: INITIAL_CAPABILITIES } });
  expect(await loadAiCatalog()).toEqual(INITIAL_CAPABILITIES);
  expect(mocks.call).toHaveBeenCalledWith({ action: 'catalog' });
  expect(mocks.getFunctions).toHaveBeenCalledWith('app', 'us-central1');
});
it('recusa catálogo incompleto, pares não suportados, datas e estados inválidos', async () => {
  for (const configurations of [
    [],
    INITIAL_CAPABILITIES.slice(1),
    [...INITIAL_CAPABILITIES.slice(1), INITIAL_CAPABILITIES[1]],
    INITIAL_CAPABILITIES.map((item) => ({ ...item, available: 'yes' })),
    INITIAL_CAPABILITIES.map((item) => ({ ...item, thinking: 'off' })),
    INITIAL_CAPABILITIES.map((item) => ({ ...item, validatedAt: 'invalid' })),
  ]) {
    mocks.call.mockResolvedValue({ data: { configurations } });
    await expect(loadAiCatalog()).rejects.toThrow('Catálogo');
  }
  mocks.call.mockResolvedValue({ data: null });
  await expect(loadAiCatalog()).rejects.toThrow('Catálogo');
});
it('mostra falhas recuperáveis sem detalhes internos', () => {
  for (const [code, message] of [
    ['unauthenticated', 'sessão'],
    ['permission-denied', 'aprovação'],
    ['not-found', 'indisponível'],
    ['failed-precondition', 'configurado'],
    ['resource-exhausted', 'Limite'],
  ])
    expect(aiProbeError({ code: `functions/${code}`, message: 'segredo' })).toContain(message);
  expect(aiProbeError(new Error('segredo'))).not.toContain('segredo');
});
