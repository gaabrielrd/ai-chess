import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  authCallback: null as null | ((user: unknown) => void),
  authError: null as null | ((error: unknown) => void),
  snapshots: [] as {
    success: (data: unknown) => void;
    error: (error: unknown) => void;
    stop: ReturnType<typeof vi.fn>;
  }[],
  authStop: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  doc: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
}));
vi.mock('@/shared/services/firebaseClient', () => ({
  firebaseClient: () => ({ auth: 'auth', db: 'named-db' }),
}));
vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: class {},
  signInWithPopup: mocks.login,
  signOut: mocks.logout,
  onAuthStateChanged: (
    _auth: unknown,
    success: (user: unknown) => void,
    error: (error: unknown) => void,
  ) => {
    mocks.authCallback = success;
    mocks.authError = error;
    return mocks.authStop;
  },
}));
vi.mock('firebase/firestore', () => ({
  doc: mocks.doc,
  collection: vi.fn(),
  query: vi.fn(),
  where: mocks.where,
  orderBy: mocks.orderBy,
  onSnapshot: (
    _reference: unknown,
    successOrOptions: unknown,
    failureOrSuccess: (data: unknown) => void,
    failure?: (error: unknown) => void,
  ) => {
    const success = (failure ? failureOrSuccess : successOrOptions) as (data: unknown) => void;
    const error = failure ?? failureOrSuccess;
    const stop = vi.fn();
    mocks.snapshots.push({ success, error, stop });
    return stop;
  },
}));
import { createFirebaseAccess, accessError } from '../services/firebaseAccess';
const user = { uid: 'member-uid', email: 'Member@Example.com', emailVerified: true };
const member = (approved: boolean, exists = true) => ({
  metadata: { fromCache: false },
  exists: () => exists,
  data: () => ({ approved }),
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.snapshots = [];
});

describe('sessão e lista privada', () => {
  it('identifica saída, e-mail não verificado e aprovação com revogação ao vivo', () => {
    const service = createFirebaseAccess();
    const listener = vi.fn();
    const stop = service.subscribe(listener);
    mocks.authCallback!(null);
    expect(listener).toHaveBeenLastCalledWith({ phase: 'signed-out' });
    mocks.authCallback!({ ...user, email: null });
    expect(listener.mock.lastCall?.[0]).toMatchObject({
      phase: 'denied',
      profile: { uid: user.uid },
    });
    mocks.authCallback!({ ...user, emailVerified: false });
    expect(listener.mock.lastCall?.[0]).toMatchObject({
      phase: 'denied',
      profile: { uid: user.uid },
    });
    mocks.authCallback!(user);
    expect(mocks.doc).toHaveBeenCalledWith('named-db', 'members', 'member@example.com');
    mocks.snapshots[0]!.success(member(true));
    expect(listener).toHaveBeenLastCalledWith({
      phase: 'approved',
      member: { uid: user.uid, email: 'member@example.com' },
      profile: { uid: user.uid, email: user.email, name: 'Member', photoURL: null },
    });
    mocks.snapshots[0]!.success(member(false));
    expect(listener.mock.lastCall?.[0]).toMatchObject({
      phase: 'denied',
      profile: { uid: user.uid },
    });
    mocks.snapshots[0]!.success(member(false, false));
    expect(listener.mock.lastCall?.[0]).toMatchObject({
      phase: 'denied',
      profile: { uid: user.uid },
    });
    stop();
    expect(mocks.authStop).toHaveBeenCalled();
    expect(mocks.snapshots[0]!.stop).toHaveBeenCalled();
    const calls = listener.mock.calls.length;
    mocks.snapshots[0]!.success(member(true));
    mocks.snapshots[0]!.error(new Error());
    mocks.authError!(new Error());
    expect(listener).toHaveBeenCalledTimes(calls);
  });
  it('ignora aprovação atrasada de sessão anterior e trata falhas', () => {
    const listener = vi.fn();
    createFirebaseAccess().subscribe(listener);
    mocks.authCallback!(user);
    mocks.authCallback!(null);
    mocks.snapshots[0]!.success(member(true));
    expect(listener).toHaveBeenLastCalledWith({ phase: 'signed-out' });
    mocks.authCallback!(user);
    mocks.snapshots[1]!.error({ code: 'permission-denied' });
    expect(listener.mock.lastCall?.[0]).toMatchObject({ phase: 'error' });
    mocks.authError!({ code: 'auth/network-request-failed' });
    expect(listener.mock.lastCall?.[0]).toMatchObject({ phase: 'error' });
  });
  it('consulta somente jogos do membro na ordem correta e rejeita registros inválidos', () => {
    const listener = vi.fn();
    const onError = vi.fn();
    const service = createFirebaseAccess();
    service.watchGames({ uid: user.uid, email: user.email }, listener, onError);
    expect(mocks.where).toHaveBeenCalledWith('ownerUid', '==', user.uid);
    expect(mocks.orderBy).toHaveBeenCalledWith('lastMoveAt', 'desc');
    const data = { ownerUid: user.uid, lastMoveAt: '2026-10-16T00:00:00Z', status: 'active' };
    const snapshot = (value: unknown) => ({ docs: [{ id: 'game-1', data: () => value }] });
    mocks.snapshots[0]!.success(snapshot(data));
    expect(listener).toHaveBeenLastCalledWith([
      { id: 'game-1', lastMoveAt: data.lastMoveAt, status: 'active' },
    ]);
    for (const bad of [
      { ...data, ownerUid: 'outro' },
      { ...data, lastMoveAt: 'inválido' },
      { ...data, status: 'unknown' },
    ])
      mocks.snapshots[0]!.success(snapshot(bad));
    expect(onError).toHaveBeenCalledTimes(3);
    expect(listener).toHaveBeenCalledTimes(1);
    mocks.snapshots[0]!.error({ code: 'permission-denied' });
    expect(onError).toHaveBeenLastCalledWith(expect.stringContaining('negou'));
  });
  it('aciona somente login Google e saída explicitamente solicitados', async () => {
    const service = createFirebaseAccess();
    await service.login();
    await service.logout();
    expect(mocks.login).toHaveBeenCalledWith('auth', expect.any(Object));
    expect(mocks.logout).toHaveBeenCalledWith('auth');
  });
  it.each([
    ['auth/popup-closed-by-user', 'cancelado'],
    ['auth/cancelled-popup-request', 'cancelado'],
    ['auth/popup-blocked', 'bloqueou'],
    ['permission-denied', 'database ai-chess'],
    ['outro', 'conexão'],
  ])('traduz %s sem expor resposta original', (code, text) => {
    expect(accessError({ code, message: 'não mostrar' })).toContain(text);
    expect(accessError(null)).toContain('conexão');
  });
});

it('expõe nome e foto HTTPS para o header sem confundir perfil com aprovação', () => {
  const listener = vi.fn();
  createFirebaseAccess().subscribe(listener);
  mocks.authCallback!({
    ...user,
    displayName: 'Gabriel Ribeiro',
    photoURL: 'https://example.com/photo.jpg',
  });
  expect(listener.mock.lastCall?.[0]).toMatchObject({
    phase: 'checking',
    profile: { name: 'Gabriel Ribeiro', photoURL: 'https://example.com/photo.jpg' },
  });
  mocks.snapshots[0]!.success(member(false));
  expect(listener.mock.lastCall?.[0]).toMatchObject({
    phase: 'denied',
    profile: { name: 'Gabriel Ribeiro' },
  });
  mocks.authCallback!({ ...user, photoURL: 'javascript:bad' });
  expect(listener.mock.lastCall?.[0]).toMatchObject({ profile: { photoURL: null } });
});

it('role administrativa independe da aprovação e exige confirmação do servidor', () => {
  const listener = vi.fn();
  createFirebaseAccess().subscribe(listener);
  mocks.authCallback!(user);
  const snapshot = (approved: boolean, role: string, fromCache = false) => ({
    exists: () => true,
    data: () => ({ approved, role }),
    metadata: { fromCache },
  });
  mocks.snapshots[0]!.success(snapshot(false, 'admin'));
  expect(listener.mock.lastCall?.[0]).toMatchObject({
    phase: 'denied',
    isAdmin: true,
    canRequest: true,
  });
  mocks.snapshots[0]!.success(snapshot(true, 'admin'));
  expect(listener.mock.lastCall?.[0]).toMatchObject({ phase: 'approved', isAdmin: true });
  mocks.snapshots[0]!.success(snapshot(true, 'admin', true));
  expect(listener.mock.lastCall?.[0]).not.toHaveProperty('isAdmin');
  mocks.snapshots[0]!.success({
    ...snapshot(true, 'admin'),
    metadata: { fromCache: false, hasPendingWrites: true },
  });
  expect(listener.mock.lastCall?.[0]).not.toHaveProperty('isAdmin');
  mocks.snapshots[0]!.success(snapshot(true, 'member'));
  expect(listener.mock.lastCall?.[0]).not.toHaveProperty('isAdmin');
});
