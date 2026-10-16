import { beforeEach, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { createRemoteGamesService, remoteGameError } from '../services/remoteGames';
import { remoteFixture } from './remoteFixture';
type Snapshot = { exists: () => boolean; data: () => unknown; metadata: { fromCache: boolean } };
const mocks = vi.hoisted(() => ({
  call: vi.fn<(value: unknown) => Promise<{ data: { id: string } | null }>>(),
  watch:
    vi.fn<
      (
        ref: unknown,
        options: unknown,
        success: (value: Snapshot) => void,
        failure: (error: unknown) => void,
      ) => () => void
    >(),
  stop: vi.fn(),
  read: vi.fn(),
}));
vi.mock('@/shared/services/firebaseClient', () => ({
  firebaseClient: () => ({ db: 'db', auth: { app: 'app' } }),
}));
vi.mock('firebase/functions', () => ({
  getFunctions: () => 'functions',
  httpsCallable: () => mocks.call,
}));
vi.mock('firebase/firestore', () => ({
  doc: () => 'ref',
  onSnapshot: mocks.watch,
  getDocFromServer: mocks.read,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.watch.mockReturnValue(mocks.stop);
});

it('envia o comando ao backend e recusa confirmação com outro identificador', async () => {
  const service = createRemoteGamesService();
  mocks.call.mockResolvedValue({ data: { id: 'game' } });
  await expect(service.command({ action: 'create', id: 'game', color: 'w' })).resolves.toEqual({
    id: 'game',
  });
  expect(mocks.call).toHaveBeenCalledWith({ action: 'create', id: 'game', color: 'w' });
  mocks.call.mockResolvedValue({ data: null });
  await expect(service.command({ action: 'advance', id: 'game', revision: 0 })).rejects.toThrow(
    'incompatível',
  );
});

it('observa documento, cache, ausência e falhas sem aceitar dados incompatíveis', async () => {
  const service = createRemoteGamesService(),
    next = vi.fn(),
    fail = vi.fn();
  const game = remoteFixture();
  const stop = service.watch(game.id, game.ownerUid, next, fail);
  await waitFor(() => expect(mocks.watch).toHaveBeenCalled());
  const success = mocks.watch.mock.calls[0]![2],
    failure = mocks.watch.mock.calls[0]![3];
  success({ exists: () => true, data: () => game, metadata: { fromCache: true } });
  expect(next).toHaveBeenLastCalledWith(game, false);
  success({ exists: () => false, data: () => null, metadata: { fromCache: false } });
  expect(next).toHaveBeenLastCalledWith(null, true);
  success({ exists: () => true, data: () => ({}), metadata: { fromCache: false } });
  expect(fail).toHaveBeenCalled();
  failure({ code: 'permission-denied' });
  expect(fail).toHaveBeenLastCalledWith({ code: 'permission-denied' });
  stop();
  expect(mocks.stop).toHaveBeenCalled();
  next.mockClear();
  fail.mockClear();
  success({ exists: () => false, data: () => null, metadata: { fromCache: false } });
  failure('late');
  expect(next).not.toHaveBeenCalled();
  expect(fail).not.toHaveBeenCalled();
});

it('não inicia a assinatura se a tela sair antes de carregar o SDK', async () => {
  const stop = createRemoteGamesService().watch('id', 'alice', vi.fn(), vi.fn());
  stop();
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(mocks.watch).not.toHaveBeenCalled();
});

it('orienta erros sem exibir mensagens internas de credenciais', () => {
  for (const [code, message] of [
    ['functions/permission-denied', 'Acesso negado'],
    ['permission-denied', 'Acesso negado'],
    ['functions/unauthenticated', 'sessão'],
    ['functions/aborted', 'partida mudou'],
    ['functions/not-found', 'publicação'],
  ])
    expect(remoteGameError({ code, message: 'secret' })).toContain(message);
  expect(
    remoteGameError({ code: 'functions/failed-precondition', message: 'Movimento ilegal.' }),
  ).toBe('Movimento ilegal.');
  expect(remoteGameError({ code: 'functions/failed-precondition' })).toContain('não aceita');
  expect(remoteGameError(new Error('Formato de partida incompatível.'))).toContain(
    'Formato de partida',
  );
  expect(remoteGameError(new Error('secret'))).not.toContain('secret');
});

it('reconcilia pelo servidor com validação de proprietário e ausência', async () => {
  const service = createRemoteGamesService(),
    game = remoteFixture();
  mocks.read.mockResolvedValue({ exists: () => true, data: () => game });
  await expect(service.read(game.id, game.ownerUid)).resolves.toEqual(game);
  await expect(service.read(game.id, 'other')).rejects.toThrow('incompatível');
  mocks.read.mockResolvedValue({ exists: () => false });
  await expect(service.read(game.id, game.ownerUid)).resolves.toBeNull();
});
