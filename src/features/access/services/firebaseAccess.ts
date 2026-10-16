import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, collection, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import { firebaseClient } from '@/shared/services/firebaseClient';

export interface Member {
  uid: string;
  email: string;
}
export type AccessState =
  | { phase: 'checking' | 'signed-out' | 'denied'; member?: never; message?: never }
  | { phase: 'approved'; member: Member; message?: never }
  | { phase: 'error'; message: string; member?: never };
export interface RemoteGameSummary {
  id: string;
  lastMoveAt: string;
  status: 'active' | 'finished';
}

export function accessError(error: unknown) {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request')
    return 'Login cancelado. Você pode tentar novamente.';
  if (code === 'auth/popup-blocked')
    return 'O navegador bloqueou a janela do Google. Permita a janela e tente novamente.';
  if (code === 'permission-denied')
    return 'O Firebase negou o acesso. Verifique a aprovação do membro e as regras da database ai-chess.';
  return 'Não foi possível acessar o Firebase. Verifique a conexão e a configuração do projeto e tente novamente.';
}
export function createFirebaseAccess() {
  const { auth, db } = firebaseClient();
  function subscribe(listener: (state: AccessState) => void) {
    let generation = 0;
    let active = true;
    let stopMember = () => {};
    const unsubscribe = onAuthStateChanged(
      auth,
      (user: User | null) => {
        const current = ++generation;
        stopMember();
        listener({ phase: 'checking' });
        if (!user) {
          listener({ phase: 'signed-out' });
          return;
        }
        if (!user.email || !user.emailVerified) {
          listener({ phase: 'denied' });
          return;
        }
        const email = user.email.toLowerCase();
        stopMember = onSnapshot(
          doc(db, 'members', email),
          (member) => {
            if (!active || generation !== current) return;
            listener(
              member.exists() && member.data().approved === true
                ? { phase: 'approved', member: { uid: user.uid, email } }
                : { phase: 'denied' },
            );
          },
          (error) => {
            if (active && generation === current)
              listener({ phase: 'error', message: accessError(error) });
          },
        );
      },
      (error) => {
        if (active) listener({ phase: 'error', message: accessError(error) });
      },
    );
    return () => {
      active = false;
      stopMember();
      unsubscribe();
    };
  }
  function watchGames(
    member: Member,
    listener: (games: RemoteGameSummary[]) => void,
    onError: (message: string) => void,
  ) {
    return onSnapshot(
      query(
        collection(db, 'games'),
        where('ownerUid', '==', member.uid),
        orderBy('lastMoveAt', 'desc'),
      ),
      (snapshot) => {
        const games: RemoteGameSummary[] = [];
        for (const document of snapshot.docs) {
          const data: Record<string, unknown> = document.data();
          if (
            data.ownerUid !== member.uid ||
            typeof data.lastMoveAt !== 'string' ||
            !Number.isFinite(Date.parse(data.lastMoveAt)) ||
            (data.status !== 'active' && data.status !== 'finished')
          ) {
            onError(
              'Há um jogo com formato incompatível na database ai-chess. Nenhum dado foi alterado.',
            );
            return;
          }
          games.push({ id: document.id, lastMoveAt: data.lastMoveAt, status: data.status });
        }
        listener(games);
      },
      (error) => onError(accessError(error)),
    );
  }
  return {
    subscribe,
    watchGames,
    login: () => signInWithPopup(auth, new GoogleAuthProvider()),
    logout: () => signOut(auth),
  };
}
export type FirebaseAccess = ReturnType<typeof createFirebaseAccess>;
