import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  call: vi.fn(),
  stop: vi.fn(),
  doc: vi.fn(),
  snapshot: null as null | ((value: unknown) => void),
  failure: null as null | ((error: unknown) => void),
}));
vi.mock('firebase/functions', () => ({
  getFunctions: () => 'functions',
  httpsCallable: () => mocks.call,
}));
vi.mock('@/shared/services/firebaseClient', () => ({
  firebaseClient: () => ({ auth: { app: 'app' }, db: 'db' }),
}));
vi.mock('firebase/firestore', () => ({
  doc: mocks.doc,
  onSnapshot: (
    _ref: unknown,
    _options: unknown,
    success: (value: unknown) => void,
    failure: (error: unknown) => void,
  ) => {
    mocks.snapshot = success;
    mocks.failure = failure;
    return mocks.stop;
  },
}));
import {
  createAccessRequestsService,
  parseAccessRequest,
  requestError,
  isRequestDenied,
} from '../services/accessRequests';
const entry = {
  uid: 'alice',
  email: 'alice@example.com',
  status: 'pending',
  createdAt: '2026-10-16T00:00:00.000Z',
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.snapshot = null;
  mocks.failure = null;
});
it('envia somente intenção e valida resposta sem inventar sucesso', async () => {
  const service = createAccessRequestsService();
  mocks.call
    .mockResolvedValueOnce({ data: { request: entry } })
    .mockResolvedValueOnce({ data: { request: null } });
  expect(await service.submit()).toEqual(entry);
  expect(mocks.call).toHaveBeenCalledWith({ action: 'request' });
  expect(await service.submit()).toBeNull();
  for (const data of [null, {}, { request: {} }]) {
    mocks.call.mockResolvedValueOnce({ data });
    await expect(service.submit()).rejects.toThrow();
  }
});
it('observa somente pedido próprio confirmado pelo servidor e limpa assinatura', async () => {
  const service = createAccessRequestsService(),
    success = vi.fn(),
    failure = vi.fn();
  const stop = service.watch('alice', 'Alice@Example.com', success, failure);
  await vi.waitFor(() => expect(mocks.snapshot).not.toBeNull());
  expect(mocks.doc).toHaveBeenCalledWith('db', 'accessRequests', 'alice@example.com');
  const snapshot = (data: unknown, cached = false) => ({
    exists: () => data !== null,
    data: () => data,
    metadata: { fromCache: cached },
  });
  mocks.snapshot!(snapshot(entry, true));
  expect(success).not.toHaveBeenCalled();
  mocks.snapshot!(snapshot(entry));
  expect(success).toHaveBeenLastCalledWith(entry);
  mocks.snapshot!(snapshot(null));
  expect(success).toHaveBeenLastCalledWith(null);
  mocks.snapshot!(snapshot({ ...entry, uid: 'other' }));
  mocks.snapshot!(snapshot({ ...entry, email: 'other@example.com' }));
  mocks.snapshot!(snapshot({}));
  expect(failure).toHaveBeenCalledTimes(3);
  mocks.failure!(new Error());
  expect(failure).toHaveBeenCalledTimes(4);
  stop();
  expect(mocks.stop).toHaveBeenCalledOnce();
  mocks.snapshot!(snapshot(entry));
  mocks.failure!(new Error());
  expect(success).toHaveBeenCalledTimes(2);
  expect(failure).toHaveBeenCalledTimes(4);
});
it('cancelamento antes de carregar SDK não inicia observador', async () => {
  const stop = createAccessRequestsService().watch('alice', entry.email, vi.fn(), vi.fn());
  stop();
  await Promise.resolve();
  await Promise.resolve();
  expect(mocks.snapshot).toBeNull();
});
it('valida solicitações decididas e traduz falhas sem expor dados brutos', () => {
  const approved = {
    ...entry,
    status: 'approved',
    reviewedAt: entry.createdAt,
    reviewedByUid: 'admin',
  };
  expect(parseAccessRequest(approved)).toEqual(approved);
  for (const bad of [
    null,
    {},
    { ...entry, createdAt: 'bad' },
    { ...approved, reviewedAt: 'bad' },
    { ...approved, reviewedByUid: null },
    { ...entry, status: 'other' },
  ])
    expect(() => parseAccessRequest(bad)).toThrow();
  expect(requestError({ code: 'permission-denied' })).toContain('Acesso negado');
  expect(requestError({ code: 'functions/unauthenticated' })).toContain('Entre novamente');
  expect(requestError({ code: 'functions/aborted' })).toContain('pedido mudou');
  expect(requestError(null)).toContain('conexão');
  expect(isRequestDenied({ code: 'functions/permission-denied' })).toBe(true);
  expect(isRequestDenied(null)).toBe(false);
});
