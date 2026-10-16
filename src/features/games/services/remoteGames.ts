import { parseRemoteGame, type RemoteGame } from '../model/remoteGame';

export interface GameCommand {
  action:
    | 'reconcile'
    | 'configure'
    | 'create'
    | 'move'
    | 'advance'
    | 'resign'
    | 'delete'
    | 'offerDraw'
    | 'answerDraw'
    | 'claim';
  timeControl?: import('../model/timeControl').TimeControl;
  id: string;
  model?: string;
  thinking?: import('@/features/ai-player').Thinking;
  settingsRevision?: number;
  color?: 'w' | 'b' | 'random';
  revision?: number;
  commandId?: string;
  move?: { from: string; to: string; promotion?: string };
  accept?: boolean;
}
export interface RemoteGamesService {
  read: (id: string, ownerUid: string) => Promise<RemoteGame | null>;
  command: (value: GameCommand) => Promise<{ id: string }>;
  watch: (
    id: string,
    ownerUid: string,
    success: (game: RemoteGame | null, synced: boolean) => void,
    failure: (error: unknown) => void,
  ) => () => void;
}
export function remoteGameError(error: unknown): string {
  const value =
    error && typeof error === 'object' ? (error as { code?: string; message?: string }) : {};
  switch (value.code) {
    case 'functions/permission-denied':
    case 'permission-denied':
      return 'Acesso negado. Confira sua aprovação e a propriedade da partida.';
    case 'functions/unauthenticated':
      return 'Sua sessão ou o App Check não foram aceitos. Entre novamente.';
    case 'functions/aborted':
      return 'A partida mudou ou a resposta ficou antiga. Recarregue para continuar.';
    case 'functions/not-found':
      return 'Partida ou função indisponível. Confira a publicação do backend.';
    case 'functions/failed-precondition':
      return value.message?.slice(0, 300) ?? 'A partida não aceita essa ação agora.';
    default:
      return error instanceof Error && error.message.startsWith('Formato de partida')
        ? error.message
        : 'Não foi possível confirmar a operação. Confira a conexão e recarregue a partida.';
  }
}
export function createRemoteGamesService(): RemoteGamesService {
  return {
    async read(id, ownerUid) {
      const [{ doc, getDocFromServer }, { firebaseClient }] = await Promise.all([
        import('firebase/firestore'),
        import('@/shared/services/firebaseClient'),
      ]);
      const snapshot = await getDocFromServer(doc(firebaseClient().db, 'games', id));
      return snapshot.exists() ? parseRemoteGame(snapshot.data(), id, ownerUid) : null;
    },
    async command(value) {
      const [{ getFunctions, httpsCallable }, { firebaseClient }] = await Promise.all([
        import('firebase/functions'),
        import('@/shared/services/firebaseClient'),
      ]);
      const call = httpsCallable<GameCommand, { id: string }>(
        getFunctions(firebaseClient().auth.app, 'us-central1'),
        'aiChessGame',
        { timeout: 245000 },
      );
      const result = await call(value);
      if (!result.data || result.data.id !== value.id)
        throw new Error('Resposta do backend incompatível.');
      return result.data;
    },
    watch(id, ownerUid, success, failure) {
      let active = true,
        stop = () => {};
      void (async () => {
        const [{ doc, onSnapshot }, { firebaseClient }] = await Promise.all([
          import('firebase/firestore'),
          import('@/shared/services/firebaseClient'),
        ]);
        if (!active) return;
        stop = onSnapshot(
          doc(firebaseClient().db, 'games', id),
          { includeMetadataChanges: true },
          (snapshot) => {
            if (!active) return;
            try {
              success(
                snapshot.exists() ? parseRemoteGame(snapshot.data(), id, ownerUid) : null,
                !snapshot.metadata.fromCache,
              );
            } catch (error) {
              failure(error);
            }
          },
          (error) => {
            if (active) failure(error);
          },
        );
      })().catch((error: unknown) => {
        if (active) failure(error);
      });
      return () => {
        active = false;
        stop();
      };
    },
  };
}
