import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { evaluateInBackground } from '../services/progressiveEvaluation';
import type { EvaluationResponse } from '../services/evaluationWorker';
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((event: MessageEvent<EvaluationResponse>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() {
    FakeWorker.all.push(this);
  }
  emit(data: EvaluationResponse) {
    this.onmessage?.(new MessageEvent('message', { data }));
  }
}
const update = { evaluation: { kind: 'score', pawns: 1 }, depth: 3 } as const;
beforeEach(() => {
  FakeWorker.all = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it('publica progresso e encerra recursos quando a busca termina', async () => {
  const next = vi.fn();
  const controller = new AbortController();
  const pending = evaluateInBackground({ moves: [] }, controller.signal, next);
  const worker = FakeWorker.all[0]!;
  expect(worker.postMessage).toHaveBeenCalledWith({
    type: 'start',
    position: { moves: [] },
    paused: false,
  });
  worker.emit({ type: 'progress', progress: update });
  expect(next).toHaveBeenCalledWith(update);
  worker.emit({ type: 'done' });
  await pending;
  expect(worker.terminate).toHaveBeenCalledOnce();
  worker.onerror?.();
  expect(worker.terminate).toHaveBeenCalledOnce();
  worker.emit({ type: 'progress', progress: update });
  expect(next).toHaveBeenCalledOnce();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(worker.postMessage).toHaveBeenCalledTimes(1);
});
it('cancela worker e ignora respostas atrasadas', async () => {
  const controller = new AbortController();
  const next = vi.fn();
  const pending = evaluateInBackground({ moves: [] }, controller.signal, next);
  controller.abort();
  await expect(pending).rejects.toThrow();
  FakeWorker.all[0]!.emit({ type: 'progress', progress: update });
  expect(next).not.toHaveBeenCalled();
  expect(FakeWorker.all[0]!.terminate).toHaveBeenCalledOnce();
  expect(() => evaluateInBackground({ moves: [] }, controller.signal, next)).toThrow();
});
it('suspende ao ocultar, retoma e entrega o último nível completo pendente', async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const next = vi.fn();
  const controller = new AbortController();
  const pending = evaluateInBackground({ moves: [] }, controller.signal, next);
  const worker = FakeWorker.all[0]!;
  expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ paused: true }));
  worker.emit({ type: 'progress', progress: update });
  expect(next).not.toHaveBeenCalled();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(worker.postMessage).toHaveBeenLastCalledWith({ type: 'visibility', paused: true });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(next).toHaveBeenCalledWith(update);
  expect(worker.postMessage).toHaveBeenLastCalledWith({ type: 'visibility', paused: false });
  worker.emit({ type: 'done' });
  await pending;
});
it('não perde resultado terminal que chega ao ocultar a aba', async () => {
  const next = vi.fn();
  const pending = evaluateInBackground({ moves: [] }, new AbortController().signal, next);
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  FakeWorker.all[0]!.emit({ type: 'progress', progress: update });
  FakeWorker.all[0]!.emit({ type: 'done' });
  await pending;
  expect(next).toHaveBeenCalledWith(update);
});
it.each(['error', 'decode', 'reported'] as const)(
  'trata falha %s e libera recursos',
  async (kind) => {
    const pending = evaluateInBackground({ moves: [] }, new AbortController().signal, vi.fn());
    const worker = FakeWorker.all[0]!;
    if (kind === 'error') worker.onerror!();
    else if (kind === 'decode') worker.onmessageerror!();
    else worker.emit({ type: 'error' });
    await expect(pending).rejects.toThrow('Não foi possível aprofundar');
    expect(worker.terminate).toHaveBeenCalledOnce();
  },
);
it('trata indisponibilidade de criação do worker', async () => {
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        throw new Error('Unavailable');
      }
    },
  );
  await expect(
    evaluateInBackground({ moves: [] }, new AbortController().signal, vi.fn()),
  ).rejects.toThrow('Unavailable');
});
