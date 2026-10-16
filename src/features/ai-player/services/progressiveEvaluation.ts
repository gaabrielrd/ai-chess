import type { Position } from '@/features/chess';
import type { EvaluationProgress } from './localEngine';
import type { EvaluationRequest, EvaluationResponse } from './evaluationWorker';
export function evaluateInBackground(
  position: Position,
  signal: AbortSignal,
  onProgress: (progress: EvaluationProgress) => void,
): Promise<void> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./evaluation.worker.ts', import.meta.url), {
      type: 'module',
    });
    let stopped = false;
    let pending: EvaluationProgress | undefined;
    const send = (request: EvaluationRequest) => worker.postMessage(request);
    const visibility = () => {
      if (!document.hidden && pending) {
        onProgress(pending);
        pending = undefined;
      }
      send({ type: 'visibility', paused: document.hidden });
    };
    const cleanup = () => {
      stopped = true;
      worker.terminate();
      document.removeEventListener('visibilitychange', visibility);
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(new DOMException('Análise cancelada.', 'AbortError'));
    };
    const fail = () => {
      if (stopped) return;
      cleanup();
      reject(new Error('Não foi possível aprofundar a avaliação.'));
    };
    worker.onmessage = (event: MessageEvent<EvaluationResponse>) => {
      if (signal.aborted || stopped) return;
      if (event.data.type === 'progress') {
        if (!document.hidden) onProgress(event.data.progress);
        else pending = event.data.progress;
      } else if (event.data.type === 'done') {
        if (pending) onProgress(pending);
        cleanup();
        resolve();
      } else fail();
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    signal.addEventListener('abort', abort, { once: true });
    document.addEventListener('visibilitychange', visibility);
    send({ type: 'start', position, paused: document.hidden });
  });
}
