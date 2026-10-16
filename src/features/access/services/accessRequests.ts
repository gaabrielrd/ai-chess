export type RequestStatus = 'pending' | 'approved' | 'rejected';
export interface AccessRequest {
  uid: string;
  email: string;
  status: RequestStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedByUid?: string;
}
export interface RequestCursor {
  email: string;
  createdAt: string;
}
export const REQUEST_LABELS: Record<RequestStatus, string> = {
  pending: 'Pendente',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};
export function parseAccessRequest(value: unknown): AccessRequest {
  const data = value as Partial<AccessRequest> | null;
  if (
    !data ||
    typeof data.uid !== 'string' ||
    !data.uid ||
    typeof data.email !== 'string' ||
    !data.email ||
    !['pending', 'approved', 'rejected'].includes(data.status ?? '') ||
    typeof data.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(data.createdAt)) ||
    (data.status !== 'pending' &&
      (typeof data.reviewedAt !== 'string' ||
        !Number.isFinite(Date.parse(data.reviewedAt)) ||
        typeof data.reviewedByUid !== 'string'))
  )
    throw new Error('Formato de solicitação incompatível.');
  return data as AccessRequest;
}
export function requestError(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code.endsWith('permission-denied'))
    return 'Acesso negado. Sua conta não tem permissão para esta operação.';
  if (code.endsWith('unauthenticated')) return 'Entre novamente com Google para continuar.';
  if (code.endsWith('aborted'))
    return 'O pedido mudou. Atualize a lista antes de decidir novamente.';
  return 'Não foi possível confirmar a operação. Verifique a conexão e tente novamente.';
}
export function isRequestDenied(error: unknown) {
  return (
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    ['permission-denied', 'functions/permission-denied', 'functions/unauthenticated'].includes(
      String(error.code),
    )
  );
}
export async function callAccess(value: object): Promise<unknown> {
  const [{ getFunctions, httpsCallable }, { firebaseClient }] = await Promise.all([
    import('firebase/functions'),
    import('@/shared/services/firebaseClient'),
  ]);
  return (
    await httpsCallable(
      getFunctions(firebaseClient().auth.app, 'us-central1'),
      'aiChessAccess',
    )(value)
  ).data;
}
export interface AccessRequestsService {
  submit: () => Promise<AccessRequest | null>;
  watch: (
    uid: string,
    email: string,
    success: (value: AccessRequest | null) => void,
    failure: (error: unknown) => void,
  ) => () => void;
}
export function createAccessRequestsService(): AccessRequestsService {
  return {
    async submit() {
      const result = (await callAccess({ action: 'request' })) as { request?: unknown } | null;
      if (!result || !('request' in result)) throw new Error('Resposta incompatível.');
      return result.request === null ? null : parseAccessRequest(result.request);
    },
    watch(uid, email, success, failure) {
      let active = true,
        stop = () => {};
      void (async () => {
        const [{ doc, onSnapshot }, { firebaseClient }] = await Promise.all([
          import('firebase/firestore'),
          import('@/shared/services/firebaseClient'),
        ]);
        if (!active) return;
        stop = onSnapshot(
          doc(firebaseClient().db, 'accessRequests', email.toLowerCase()),
          { includeMetadataChanges: true },
          (snapshot) => {
            if (!active || snapshot.metadata.fromCache) return;
            try {
              const entry = snapshot.exists() ? parseAccessRequest(snapshot.data()) : null;
              if (entry && (entry.uid !== uid || entry.email !== email.toLowerCase()))
                throw new Error('Identidade incompatível.');
              success(entry);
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
