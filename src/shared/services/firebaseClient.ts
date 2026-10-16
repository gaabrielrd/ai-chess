import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { env } from '@/shared/config';

export const FIRESTORE_DATABASE = 'ai-chess';
const APP_NAME = 'ai-chess';

// Só chamado na rota conectada. O modo local não inicializa Firebase.
export function firebaseClient() {
  if (!env.firebase)
    throw new Error('Configure os campos públicos do app Web Firebase para entrar com Google.');
  const app =
    getApps().find((candidate) => candidate.name === APP_NAME) ??
    initializeApp(env.firebase, APP_NAME);
  return { auth: getAuth(app), db: getFirestore(app, FIRESTORE_DATABASE) };
}
