import {
  INITIAL_CAPABILITIES,
  isAiConfiguration,
  type AiCapability,
} from '../model/aiConfiguration';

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
      return 'Sua sessão não foi aceita. Entre novamente para carregar os modelos.';
    case 'functions/permission-denied':
      return 'Sua conta não tem acesso aos modelos. Confira sua aprovação.';
    case 'functions/not-found':
      return 'O catálogo de modelos está indisponível no momento. Tente novamente mais tarde.';
    case 'functions/failed-precondition':
      return 'O catálogo de modelos ainda não está configurado.';
    case 'functions/resource-exhausted':
      return 'Limite de consultas atingido. Tente novamente mais tarde.';
    default:
      return 'Não foi possível carregar os modelos. Confira sua conexão e tente novamente.';
  }
}
