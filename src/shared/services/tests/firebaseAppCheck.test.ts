import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  env: { appCheck: null as null | { siteKey: string; debug: boolean } },
  initialize: vi.fn(),
  provider: vi.fn(),
}));
vi.mock('@/shared/config', () => ({ env: mocks.env }));
vi.mock('firebase/app-check', () => ({
  initializeAppCheck: mocks.initialize,
  ReCaptchaEnterpriseProvider: class {
    constructor(key: string) {
      mocks.provider(key);
    }
  },
}));
import { initializeFirebaseAppCheck } from '../firebaseAppCheck';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.appCheck = null;
  vi.stubGlobal('window', { location: { hostname: 'localhost' } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(globalThis, 'FIREBASE_APPCHECK_DEBUG_TOKEN');
});
const app = () => ({ name: 'ai-chess' }) as FirebaseApp;
describe('App Check explícito', () => {
  it('não inicializa nada sem configuração', () => {
    initializeFirebaseAppCheck(app());
    expect(mocks.initialize).not.toHaveBeenCalled();
  });
  it('inicializa uma vez por app e habilita debug antes de pedir tokens', () => {
    mocks.env.appCheck = { siteKey: 'site-public-key', debug: true };
    const instance = app();
    initializeFirebaseAppCheck(instance);
    initializeFirebaseAppCheck(instance);
    expect(mocks.initialize).toHaveBeenCalledOnce();
    expect(mocks.provider).toHaveBeenCalledWith('site-public-key');
    expect(mocks.initialize).toHaveBeenCalledWith(
      instance,
      expect.objectContaining({ isTokenAutoRefreshEnabled: true }),
    );
    expect(Reflect.get(globalThis, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBe(true);
  });
  it('usa provider real sem ativar debug quando não solicitado', () => {
    mocks.env.appCheck = { siteKey: 'site-public-key', debug: false };
    initializeFirebaseAppCheck(app());
    expect(mocks.initialize).toHaveBeenCalledOnce();
    expect(Reflect.get(globalThis, 'FIREBASE_APPCHECK_DEBUG_TOKEN')).toBeUndefined();
  });
  it('recusa debug fora de loopback sem inicializar SDK', () => {
    vi.stubGlobal('window', { location: { hostname: 'app.example.com' } });
    mocks.env.appCheck = { siteKey: 'site-public-key', debug: true };
    expect(() => initializeFirebaseAppCheck(app())).toThrow('localhost');
    expect(mocks.initialize).not.toHaveBeenCalled();
  });
});
