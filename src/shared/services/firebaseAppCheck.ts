import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { env } from '@/shared/config';

const initialized = new WeakSet<FirebaseApp>();

// Chamado somente na inicialização explícita da rota conectada.
export function initializeFirebaseAppCheck(app: FirebaseApp) {
  if (!env.appCheck || initialized.has(app)) return;
  if (env.appCheck.debug) {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname))
      throw new Error('App Check debug só pode ser usado em localhost.');
    // O SDK gera e mostra o token no console do navegador. Nunca o versionar.
    (
      globalThis as typeof globalThis & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(env.appCheck.siteKey),
    isTokenAutoRefreshEnabled: true,
  });
  initialized.add(app);
}
