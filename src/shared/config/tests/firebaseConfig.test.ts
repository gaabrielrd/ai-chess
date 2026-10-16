import { describe, expect, it } from 'vitest';
import { createEnv } from '../env';
const raw = (values: Record<string, string> = {}): ImportMetaEnv => ({
  MODE: 'test',
  PROD: false,
  DEV: true,
  SSR: false,
  BASE_URL: '/',
  ...values,
});

describe('configuração pública opcional do Firebase', () => {
  it('não exige configuração para jogar localmente', () => {
    expect(createEnv(raw()).firebase).toBeNull();
  });
  it('rejeita configuração parcial sem expor valores', () => {
    expect(() => createEnv(raw({ VITE_FIREBASE_API_KEY: 'valor-publico-teste' }))).toThrow(
      'Firebase incompleta',
    );
    expect(() => createEnv(raw({ VITE_FIREBASE_API_KEY: 'valor-publico-teste' }))).not.toThrow(
      'valor-publico-teste',
    );
  });
  it('agrupa os quatro campos públicos', () => {
    expect(
      createEnv(
        raw({
          VITE_FIREBASE_API_KEY: 'public',
          VITE_FIREBASE_AUTH_DOMAIN: 'project.firebaseapp.com',
          VITE_FIREBASE_PROJECT_ID: 'project',
          VITE_FIREBASE_APP_ID: 'app',
        }),
      ).firebase,
    ).toEqual({
      apiKey: 'public',
      authDomain: 'project.firebaseapp.com',
      projectId: 'project',
      appId: 'app',
    });
  });
});

describe('configuração de App Check', () => {
  const firebase = {
    VITE_FIREBASE_API_KEY: 'public',
    VITE_FIREBASE_AUTH_DOMAIN: 'project.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'project',
    VITE_FIREBASE_APP_ID: 'app',
    VITE_FIREBASE_APPCHECK_SITE_KEY: 'recaptcha-public',
  };
  it('permite provider sem debug e exige configuração Firebase', () => {
    expect(createEnv(raw(firebase)).appCheck).toEqual({
      siteKey: 'recaptcha-public',
      debug: false,
    });
    expect(() => createEnv(raw({ VITE_FIREBASE_APPCHECK_SITE_KEY: 'recaptcha-public' }))).toThrow(
      'App Check exige',
    );
  });
  it('permite debug somente no modo local em desenvolvimento', () => {
    const config = raw({ ...firebase, VITE_FIREBASE_APPCHECK_DEBUG: 'true' });
    expect(createEnv({ ...config, MODE: 'ai-local' }).appCheck?.debug).toBe(true);
    expect(() => createEnv(config)).toThrow('somente em desenvolvimento');
    expect(() => createEnv({ ...config, MODE: 'ai-local', PROD: true, DEV: false })).toThrow(
      'somente em desenvolvimento',
    );
  });
  it('rejeita flag inválida e debug sem chave pública do provider', () => {
    expect(() =>
      createEnv(raw({ ...firebase, VITE_FIREBASE_APPCHECK_DEBUG: 'token-nao-e-booleano' })),
    ).toThrow('true ou false');
    expect(() =>
      createEnv({ ...raw({ VITE_FIREBASE_APPCHECK_DEBUG: 'true' }), MODE: 'ai-local' }),
    ).toThrow('debug exige');
    expect(
      createEnv(raw({ ...firebase, VITE_FIREBASE_APPCHECK_DEBUG: 'false' })).appCheck?.debug,
    ).toBe(false);
  });
});
