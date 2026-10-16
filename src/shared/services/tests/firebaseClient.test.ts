import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  env: {
    firebase: null as null | {
      apiKey: string;
      authDomain: string;
      projectId: string;
      appId: string;
    },
  },
  getApps: vi.fn((): { name: string }[] => []),
  initializeApp: vi.fn(() => ({ name: 'ai-chess' })),
  getAuth: vi.fn(() => 'auth'),
  getFirestore: vi.fn(() => 'db'),
}));
vi.mock('../firebaseAppCheck', () => ({ initializeFirebaseAppCheck: vi.fn() }));
vi.mock('@/shared/config', () => ({ env: mocks.env }));
vi.mock('firebase/app', () => ({ getApps: mocks.getApps, initializeApp: mocks.initializeApp }));
vi.mock('firebase/auth', () => ({ getAuth: mocks.getAuth }));
vi.mock('firebase/firestore', () => ({ getFirestore: mocks.getFirestore }));
import { firebaseClient } from '../firebaseClient';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.firebase = {
    apiKey: 'public',
    authDomain: 'project.firebaseapp.com',
    projectId: 'project',
    appId: 'web',
  };
  mocks.getApps.mockReturnValue([]);
});

describe('isolamento Firebase', () => {
  it('usa app próprio e exclusivamente a database nomeada ai-chess', () => {
    expect(firebaseClient()).toEqual({ auth: 'auth', db: 'db' });
    expect(mocks.initializeApp).toHaveBeenCalledWith(mocks.env.firebase, 'ai-chess');
    expect(mocks.getFirestore).toHaveBeenCalledWith({ name: 'ai-chess' }, 'ai-chess');
  });
  it('reutiliza apenas o app de nome ai-chess', () => {
    mocks.getApps.mockReturnValue([{ name: 'outro-app' }, { name: 'ai-chess' }]);
    firebaseClient();
    expect(mocks.initializeApp).not.toHaveBeenCalled();
  });
  it('não inicializa serviços se faltar configuração', () => {
    mocks.env.firebase = null;
    expect(() => firebaseClient()).toThrow('Configure');
    expect(mocks.initializeApp).not.toHaveBeenCalled();
    expect(mocks.getFirestore).not.toHaveBeenCalled();
  });
});
