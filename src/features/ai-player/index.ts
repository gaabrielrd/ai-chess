export { engineMove, LOCAL_DIFFICULTIES, DEFAULT_DIFFICULTY } from './services/localEngine';
export type { LocalDifficulty } from './services/localEngine';
export { randomMove, randomDrawDecision } from './services/randomPlayer';
export { AiConnectionTest } from './components/AiConnectionTest';

export { analyzePosition } from './services/localEngine';
export type { PositionEvaluation } from './services/localEngine';
export { EvaluationBar } from './components/EvaluationBar';

export {
  AI_MODELS,
  DEFAULT_AI,
  THINKING_LABELS,
  isAiConfiguration,
  aiLabel,
} from './model/aiConfiguration';
export type { Thinking, AiConfiguration, AiCapability } from './model/aiConfiguration';
export { AiCatalogProvider, AiConfigurationFields } from './components/AiCatalog';

export { useAiCatalog } from './model/aiCatalogContext';
