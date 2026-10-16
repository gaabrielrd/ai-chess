import { beforeEach, expect, it, vi } from 'vitest';
import { runEvaluationWorker, type EvaluationWorkerScope } from '../services/evaluationWorker';
import { deepenPosition } from '../services/localEngine';
vi.mock('../services/localEngine', () => ({ deepenPosition: vi.fn() }));
beforeEach(() => {
  vi.mocked(deepenPosition).mockReset();
});
function worker() {
  const scope: EvaluationWorkerScope = { onmessage: null, postMessage: vi.fn() };
  runEvaluationWorker(scope);
  const start = (paused = false) =>
    scope.onmessage!(
      new MessageEvent('message', { data: { type: 'start', position: { moves: [] }, paused } }),
    );
  const pause = (paused: boolean) =>
    scope.onmessage!(new MessageEvent('message', { data: { type: 'visibility', paused } }));
  return { scope, start, pause };
}
it('aguarda visibilidade, publica níveis e conclusão sem iniciar buscas duplicadas', async () => {
  vi.mocked(deepenPosition).mockImplementation(async (_position, next, _signal, checkpoint) => {
    await checkpoint!();
    next({ evaluation: { kind: 'draw' }, depth: 0 });
  });
  const { scope, start, pause } = worker();
  start(true);
  await Promise.resolve();
  expect(deepenPosition).not.toHaveBeenCalled();
  pause(false);
  await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledWith({ type: 'done' }));
  expect(scope.postMessage).toHaveBeenCalledWith({
    type: 'progress',
    progress: { evaluation: { kind: 'draw' }, depth: 0 },
  });
  start();
  expect(deepenPosition).toHaveBeenCalledOnce();
});
it('suspende entre lotes e retoma a mesma busca', async () => {
  let checkpoint!: () => Promise<void>;
  let finish!: () => void;
  vi.mocked(deepenPosition).mockImplementation((_position, _next, _signal, wait) => {
    checkpoint = wait!;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  const { start, pause } = worker();
  start();
  await vi.waitFor(() => expect(deepenPosition).toHaveBeenCalledOnce());
  pause(true);
  const resumed = vi.fn();
  const waiting = checkpoint().then(resumed);
  await Promise.resolve();
  expect(resumed).not.toHaveBeenCalled();
  pause(false);
  await waiting;
  expect(resumed).toHaveBeenCalledOnce();
  finish();
});
it('reporta falha sem expor detalhes internos', async () => {
  vi.mocked(deepenPosition).mockRejectedValue(new Error('internal'));
  const { scope, start } = worker();
  start();
  await vi.waitFor(() => expect(scope.postMessage).toHaveBeenCalledWith({ type: 'error' }));
});
