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
