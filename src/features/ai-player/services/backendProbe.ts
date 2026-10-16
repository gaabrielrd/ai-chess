import { legalMoves } from '@/features/chess';

export interface AiProbeResult {
  model: string;
  san: string;
  explanation: string;
}

export async function testAiConnection(): Promise<AiProbeResult> {
  const [{ getFunctions, httpsCallable }, { firebaseClient }] = await Promise.all([
    import('firebase/functions'),
    import('@/shared/services/firebaseClient'),
  ]);
  const { auth } = firebaseClient();
  const call = httpsCallable<Record<string, never>, unknown>(
    getFunctions(auth.app, 'us-central1'),
    'aiChessProbe',
    { timeout: 95000 },
  );
  const { data } = await call({});
  if (!data || typeof data !== 'object') throw new Error('Resposta de teste inválida.');
  const value = data as Record<string, unknown>;
  const move = value.move as Record<string, unknown> | undefined;
  const legal = legalMoves({ moves: [] }).find(
    (candidate) => candidate.from === move?.from && candidate.to === move?.to,
  );
  if (
    value.model !== 'gemini-3.5-flash-lite' ||
    !legal ||
    value.san !== legal.san ||
    typeof value.explanation !== 'string' ||
    !value.explanation.trim() ||
    value.explanation.length > 400
  ) {
    throw new Error('Resposta de teste inválida.');
  }
  return { model: value.model, san: legal.san, explanation: value.explanation.trim() };
}

export function aiProbeError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  switch (code) {
    case 'functions/unauthenticated':
      return 'Sua sessão ou o App Check não foram aceitos. Entre novamente e confira o token de debug.';
    case 'functions/permission-denied':
      return 'Acesso ao teste negado. Confira a aprovação do membro.';
    case 'functions/not-found':
      return 'A função aiChessProbe ainda não está disponível. Publique o backend antes de testar.';
    case 'functions/failed-precondition':
      return 'Modelo indisponível ou sem acesso no projeto. Nenhum outro modelo foi usado.';
    case 'functions/resource-exhausted':
      return 'Limite do modelo atingido. Tente novamente mais tarde.';
    default:
      return 'Não foi possível validar a conexão com a IA. Confira a publicação, o secret e a conexão; depois tente novamente.';
  }
}
