import { legalMoves } from '@/features/chess';
import {
  DEFAULT_AI,
  INITIAL_CAPABILITIES,
  isAiConfiguration,
  type AiCapability,
  type AiConfiguration,
} from '../model/aiConfiguration';

export interface AiProbeResult {
  thinking: AiConfiguration['thinking'];
  model: string;
  san: string;
  explanation: string;
}

async function callProbe(data: unknown): Promise<unknown> {
  const [{ getFunctions, httpsCallable }, { firebaseClient }] = await Promise.all([
    import('firebase/functions'),
    import('@/shared/services/firebaseClient'),
  ]);
  const { auth } = firebaseClient();
  const call = httpsCallable<unknown, unknown>(
    getFunctions(auth.app, 'us-central1'),
    'aiChessProbe',
    { timeout: 95000 },
  );
  return (await call(data)).data;
}

export async function testAiConnection(
  config: AiConfiguration = DEFAULT_AI,
): Promise<AiProbeResult> {
  const data = await callProbe(config);
  if (!data || typeof data !== 'object') throw new Error('Resposta de teste inválida.');
  const value = data as Record<string, unknown>;
  const move = value.move as Record<string, unknown> | undefined;
  const legal = legalMoves({ moves: [] }).find(
    (candidate) => candidate.from === move?.from && candidate.to === move?.to,
  );
  if (
    value.model !== config.model ||
    (value.thinking ?? 'default') !== config.thinking ||
    !legal ||
    value.san !== legal.san ||
    typeof value.explanation !== 'string' ||
    !value.explanation.trim() ||
    value.explanation.length > 400
  ) {
    throw new Error('Resposta de teste inválida.');
  }
  return {
    model: value.model,
    thinking: config.thinking,
    san: legal.san,
    explanation: value.explanation.trim(),
  };
}

export async function loadAiCatalog(): Promise<AiCapability[]> {
  const data = await callProbe({ action: 'catalog' });
  if (
    !data ||
    typeof data !== 'object' ||
    !('configurations' in data) ||
    !Array.isArray(data.configurations)
  )
    throw new Error('Catálogo inválido.');
  const configs: AiCapability[] = data.configurations.map((raw: unknown) => {
    const value = raw as Record<string, unknown> | null;
    if (
      !value ||
      !isAiConfiguration(value.model, value.thinking) ||
      typeof value.available !== 'boolean' ||
      (value.validatedAt !== null &&
        (typeof value.validatedAt !== 'string' || !Number.isFinite(Date.parse(value.validatedAt))))
    )
      throw new Error('Catálogo inválido.');
    return {
      model: value.model as string,
      thinking: value.thinking,
      available: value.available,
      validatedAt: value.validatedAt,
    };
  });
  if (
    configs.length !== INITIAL_CAPABILITIES.length ||
    INITIAL_CAPABILITIES.some(
      (expected) =>
        configs.filter(
          (item) => item.model === expected.model && item.thinking === expected.thinking,
        ).length !== 1,
    )
  )
    throw new Error('Catálogo incompleto.');
  return configs;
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
