import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeFirebaseAppCheck } from './firebaseAppCheck';
import { env } from '@/shared/config';

export const FIRESTORE_DATABASE = 'ai-chess';
const APP_NAME = 'ai-chess';

// Ativado pela rota Gemini ou login explícito; o boot local permanece isolado.
export function firebaseClient() {
  if (!env.firebase)
    throw new Error('Configure os campos públicos do app Web Firebase para entrar com Google.');
  const app =
    getApps().find((candidate) => candidate.name === APP_NAME) ??
    initializeApp(env.firebase, APP_NAME);
  initializeFirebaseAppCheck(app);
  return { auth: getAuth(app), db: getFirestore(app, FIRESTORE_DATABASE) };
}
