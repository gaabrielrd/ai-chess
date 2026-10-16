export const AI_MODELS = [
  {
    model: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    levels: ['default', 'minimal', 'low', 'medium', 'high'],
  },
  {
    model: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    levels: ['default', 'low', 'medium', 'high'],
  },
  {
    model: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    levels: ['default', 'low', 'medium', 'high'],
  },
] as const;
export type Thinking = 'default' | 'minimal' | 'low' | 'medium' | 'high';
export interface AiConfiguration {
  model: string;
  thinking: Thinking;
}
export interface AiCapability extends AiConfiguration {
  available: boolean;
  validatedAt: string | null;
}
export const DEFAULT_AI: AiConfiguration = { model: AI_MODELS[0].model, thinking: 'default' };
export const THINKING_LABELS: Record<Thinking, string> = {
  default: 'Padrão do modelo',
  minimal: 'Mínimo',
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
};
export function isAiConfiguration(model: unknown, thinking: unknown): thinking is Thinking {
  return AI_MODELS.some(
    (item) => item.model === model && (item.levels as readonly unknown[]).includes(thinking),
  );
}
export function aiLabel(config: AiConfiguration) {
  return `${AI_MODELS.find((item) => item.model === config.model)?.label ?? config.model} · ${THINKING_LABELS[config.thinking]}`;
}
export const INITIAL_CAPABILITIES: AiCapability[] = AI_MODELS.flatMap(({ model, levels }) =>
  levels.map((thinking) => ({
    model,
    thinking,
    available: model === DEFAULT_AI.model && thinking === DEFAULT_AI.thinking,
    validatedAt: null,
  })),
);
