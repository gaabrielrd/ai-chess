import type { Position } from '@/features/chess';
import { deepenPosition, type EvaluationProgress } from './localEngine';
export type EvaluationRequest =
  { type: 'start'; position: Position; paused: boolean } | { type: 'visibility'; paused: boolean };
export type EvaluationResponse =
  { type: 'progress'; progress: EvaluationProgress } | { type: 'done' } | { type: 'error' };
export interface EvaluationWorkerScope {
  onmessage: ((event: MessageEvent<EvaluationRequest>) => void) | null;
  postMessage: (response: EvaluationResponse) => void;
}
export function runEvaluationWorker(scope: EvaluationWorkerScope) {
  let started = false;
  let paused = false;
  let resume: (() => void) | undefined;
  const checkpoint = async () => {
    if (paused)
      await new Promise<void>((resolve) => {
        resume = resolve;
      });
  };
  scope.onmessage = (event) => {
    const request = event.data;
    paused = request.paused;
    if (!paused) {
      resume?.();
      resume = undefined;
    }
    if (request.type !== 'start' || started) return;
    started = true;
    void (async () => {
      await checkpoint();
      await deepenPosition(
        request.position,
        (progress) => scope.postMessage({ type: 'progress', progress }),
        undefined,
        checkpoint,
      );
    })().then(
      () => scope.postMessage({ type: 'done' }),
      () => scope.postMessage({ type: 'error' }),
    );
  };
}
