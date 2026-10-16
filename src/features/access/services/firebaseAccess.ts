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
export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  photoURL: string | null;
}
export type AccessState = (
  | { phase: 'checking' | 'signed-out' | 'denied'; member?: never; message?: never }
  | { phase: 'approved'; member: Member; message?: never }
  | { phase: 'error'; message: string; member?: never }
) & { profile?: UserProfile; isAdmin?: boolean; canRequest?: boolean };
export interface RemoteGameSummary {
  id: string;
  lastMoveAt: string;
  status: 'active' | 'finished';
  model?: string;
  thinking?: string;
  human?: 'w' | 'b';
  movesCount?: number;
}

import { accessError } from '../model/accessError';
export { accessError } from '../model/accessError';
export function createFirebaseAccess() {
  const { auth, db } = firebaseClient();
  function subscribe(listener: (state: AccessState) => void) {
    let generation = 0;
    let active = true;
    let stopMember = () => {};
    const unsubscribe = onAuthStateChanged(
      auth,
      (user: User | null) => {
        if (!active) return;
        const current = ++generation;
        stopMember();
        if (!user) {
          listener({ phase: 'signed-out' });
          return;
        }
        const profile: UserProfile = {
          uid: user.uid,
          email: user.email ?? '',
          name: user.displayName?.trim() || user.email?.split('@')[0] || 'Sua conta',
          photoURL: user.photoURL?.startsWith('https://') ? user.photoURL : null,
        };
        listener({ phase: 'checking', profile });
        if (!user.email || !user.emailVerified) {
          listener({ phase: 'denied', profile });
          return;
        }
        const email = user.email.toLowerCase();
        stopMember = onSnapshot(
          doc(db, 'members', email),
          { includeMetadataChanges: true },
          (member) => {
            if (!active || generation !== current) return;
            const isAdmin =
              member.exists() &&
              member.data().role === 'admin' &&
              !member.metadata.fromCache &&
              !member.metadata.hasPendingWrites;
            const permissions = { ...(isAdmin ? { isAdmin: true } : {}) };
            listener(
              member.exists() && member.data().approved === true
                ? { phase: 'approved', member: { uid: user.uid, email }, profile, ...permissions }
                : { phase: 'denied', profile, canRequest: true, ...permissions },
            );
          },
          (error) => {
            if (active && generation === current)
              listener({ phase: 'error', message: accessError(error), profile });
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
          games.push({
            id: document.id,
            lastMoveAt: data.lastMoveAt,
            status: data.status,
            ...(typeof data.model === 'string' ? { model: data.model } : {}),
            ...(typeof data.thinking === 'string' ? { thinking: data.thinking } : {}),
            ...(data.human === 'w' || data.human === 'b' ? { human: data.human } : {}),
            ...(Array.isArray(data.moves) ? { movesCount: data.moves.length } : {}),
          });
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
