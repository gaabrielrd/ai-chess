import { HttpsError } from 'firebase-functions/v2/https';

export const GAME_MODEL = 'gemini-3.5-flash-lite';
export const MODELS = [
  { model: GAME_MODEL, levels: ['default', 'minimal', 'low', 'medium', 'high'] },
  { model: 'gemini-3.8-flash', levels: ['default', 'low', 'medium', 'high'] },
  { model: 'gemini-4-argon', levels: ['default', 'low', 'medium', 'high'] },
];
export function configuration(model = GAME_MODEL, thinking = 'default') {
  if (!MODELS.some((item) => item.model === model && item.levels.includes(thinking)))
    throw new HttpsError('invalid-argument', 'Combinação de modelo e raciocínio não suportada.');
  return { model, thinking };
}
export const configurationKey = ({ model, thinking }) => `${model}__${thinking}`;
export const legacyConfiguration = ({ model, thinking }) =>
  model === GAME_MODEL && thinking === 'default';
export function catalog(receipts = {}) {
  return MODELS.flatMap(({ model, levels }) =>
    levels.map((thinking) => {
      const config = { model, thinking },
        receipt = receipts[configurationKey(config)];
      const valid =
        receipt?.version === 1 &&
        receipt?.model === model &&
        receipt?.thinking === thinking &&
        typeof receipt?.validatedAt === 'string' &&
        Number.isFinite(Date.parse(receipt.validatedAt));
      return {
        ...config,
        available: legacyConfiguration(config) || valid,
        validatedAt: valid ? receipt.validatedAt : null,
      };
    }),
  );
}
export function requireValidated(receipts, config) {
  if (
    !catalog(receipts).some(
      (item) => item.model === config.model && item.thinking === config.thinking && item.available,
    )
  )
    throw new HttpsError(
      'failed-precondition',
      'Esta configuração ainda não está disponível. Escolha outra opção ou tente novamente mais tarde.',
    );
}
