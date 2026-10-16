import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { usePremoves } from '../hooks/usePremoves';
import type { Ply, Position, Outcome } from '@/features/chess';

const opening = [{ from: 'e2', to: 'e4' }] as const;
const options = (moves: readonly Ply[] = opening) => ({
  scope: 'game',
  game: {
    moves,
    human: 'w' as const,
    outcome: null as Outcome | null,
    drawOffer: null as string | null,
  },
  ready: true,
  failed: false,
  suspended: false,
  submit: vi.fn<(move: Ply) => Promise<boolean>>(() => Promise.resolve(true)),
});
afterEach(() => {
  document.querySelectorAll('dialog').forEach((dialog) => dialog.remove());
  vi.restoreAllMocks();
});

it('executa um item por turno, ignora repetições e mantém a ordem', async () => {
  const props = options();
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() => {
    result.current.enqueue({ from: 'g1', to: 'f3', pieceId: 'g1' });
    result.current.enqueue({ from: 'f3', to: 'g5', pieceId: 'g1' });
  });
  const afterAi = [...opening, { from: 'e7', to: 'e5' }] as const;
  rerender({ ...props, game: { ...props.game, moves: afterAi } });
  await waitFor(() => expect(props.submit).toHaveBeenCalledTimes(1));
  expect(props.submit).toHaveBeenLastCalledWith({ from: 'g1', to: 'f3' });
  rerender({ ...props, game: { ...props.game, moves: [...afterAi] } });
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  expect(props.submit).toHaveBeenCalledTimes(1);
  const afterHuman = [...afterAi, { from: 'g1', to: 'f3' }] as const;
  rerender({ ...props, game: { ...props.game, moves: afterHuman } });
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  rerender({ ...props, game: { ...props.game, moves: [...afterHuman, { from: 'b8', to: 'c6' }] } });
  await waitFor(() => expect(props.submit).toHaveBeenCalledTimes(2));
  expect(props.submit).toHaveBeenLastCalledWith({ from: 'f3', to: 'g5' });
  rerender({
    ...props,
    game: {
      ...props.game,
      moves: [...afterHuman, { from: 'b8', to: 'c6' }, { from: 'f3', to: 'g5' }],
    },
  });
  await waitFor(() => expect(result.current.items).toHaveLength(0));
});

it('aceita recaptura sobre peça própria e cancela toda a fila se a previsão falhar', async () => {
  const props = options([
    { from: 'd2', to: 'd4' },
    { from: 'e7', to: 'e5' },
    { from: 'g1', to: 'f3' },
  ]);
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() => {
    result.current.enqueue({ from: 'd1', to: 'd4', pieceId: 'd1' });
    result.current.enqueue({ from: 'd4', to: 'd5', pieceId: 'd1' });
  });
  rerender({
    ...props,
    game: { ...props.game, moves: [...props.game.moves, { from: 'e5', to: 'd4' }] },
  });
  await waitFor(() => expect(props.submit).toHaveBeenCalledWith({ from: 'd1', to: 'd4' }));
  // A different prediction: a pawn's diagonal requires a capturable piece.
  const other = options();
  rerender({ ...other, scope: 'other' });
  act(() => result.current.enqueue({ from: 'e4', to: 'd5', pieceId: 'e2' }));
  rerender({
    ...other,
    scope: 'other',
    game: { ...other.game, moves: [...opening, { from: 'e7', to: 'e5' }] },
  });
  await waitFor(() => expect(result.current.message).toMatch(/não é legal/));
  expect(result.current.items).toHaveLength(0);
  expect(other.submit).not.toHaveBeenCalled();
});

it('executa uma fuga de rei que era ilegal antes da jogada adversária', async () => {
  const props = options([]);
  const position: Position = { initialFen: '7k/8/8/8/8/8/r7/4K3 b - - 0 1', moves: [] };
  const initial = { ...props, game: { ...props.game, ...position } };
  const { result, rerender } = renderHook(usePremoves, { initialProps: initial });
  act(() => result.current.enqueue({ from: 'e1', to: 'e2', pieceId: 'e1' }));
  rerender({ ...initial, game: { ...initial.game, moves: [{ from: 'a2', to: 'a1' }] } });
  await waitFor(() => expect(props.submit).toHaveBeenCalledWith({ from: 'e1', to: 'e2' }));
});

it('Esc em qualquer foco limpa fila e impede envio após retorno ao turno', async () => {
  const props = options();
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() => result.current.enqueue({ from: 'g1', to: 'f3', pieceId: 'g1' }));
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  expect(result.current.items).toHaveLength(0);
  rerender({ ...props, game: { ...props.game, moves: [...opening, { from: 'e7', to: 'e5' }] } });
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  expect(props.submit).not.toHaveBeenCalled();
});

it('cancela quando a peça prevista é capturada, sem substituí-la por outro ocupante', async () => {
  const props = options([]);
  const position = { initialFen: '6rk/8/8/8/8/8/6N1/4K3 b - - 0 1', moves: [] as Ply[] };
  const initial = { ...props, game: { ...props.game, ...position } };
  const { result, rerender } = renderHook(usePremoves, { initialProps: initial });
  act(() => result.current.enqueue({ from: 'g2', to: 'e3', pieceId: 'g2' }));
  rerender({ ...initial, game: { ...initial.game, moves: [{ from: 'g8', to: 'g2' }] } });
  await waitFor(() => expect(result.current.message).toMatch(/não é legal/));
  expect(props.submit).not.toHaveBeenCalled();
});

it('Esc durante envio descarta a cauda sem tentar desfazer o lance em andamento', async () => {
  const props = options();
  let finish: ((success: boolean) => void) | undefined;
  props.submit.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() => {
    result.current.enqueue({ from: 'g1', to: 'f3', pieceId: 'g1' });
    result.current.enqueue({ from: 'f3', to: 'g5', pieceId: 'g1' });
  });
  const afterAi: Ply[] = [...opening, { from: 'e7', to: 'e5' }];
  rerender({ ...props, game: { ...props.game, moves: afterAi } });
  await waitFor(() => expect(props.submit).toHaveBeenCalledTimes(1));
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  });
  expect(result.current.items).toHaveLength(0);
  act(() => {
    finish!(true);
  });
  rerender({
    ...props,
    game: {
      ...props.game,
      moves: [...afterAi, { from: 'g1', to: 'f3' }, { from: 'b8', to: 'c6' }],
    },
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  expect(props.submit).toHaveBeenCalledTimes(1);
});

it('aguarda confirmação, diálogo, visibilidade e oferta sem consumir a fila', async () => {
  const props = options();
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() => result.current.enqueue({ from: 'g1', to: 'f3', pieceId: 'g1' }));
  const next = {
    ...props,
    game: { ...props.game, moves: Array<Ply>(...opening, { from: 'e7', to: 'e5' }) },
  };
  rerender({ ...next, ready: false });
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  expect(props.submit).not.toHaveBeenCalled();
  rerender({ ...next, suspended: true });
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  rerender({ ...next, game: { ...next.game, drawOffer: 'computer' } });
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  expect(props.submit).not.toHaveBeenCalled();
  const dialog = document.createElement('dialog');
  dialog.setAttribute('open', '');
  document.body.append(dialog);
  rerender(next);
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  expect(props.submit).not.toHaveBeenCalled();
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  act(() => dialog.removeAttribute('open'));
  await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
  expect(props.submit).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await waitFor(() => expect(props.submit).toHaveBeenCalledTimes(1));
});

it.each([
  'failure',
  'rejection',
  'divergence',
  'external',
  'finished',
  'access',
  'captured',
] as const)('cancela sem repetir em %s', async (scenario) => {
  const props = options();
  if (scenario === 'failure') props.submit.mockResolvedValue(false);
  if (scenario === 'rejection') props.submit.mockRejectedValue(new Error('offline'));
  const { result, rerender } = renderHook(usePremoves, { initialProps: props });
  act(() =>
    result.current.enqueue({
      from: 'g1',
      to: 'f3',
      pieceId: scenario === 'captured' ? 'missing' : 'g1',
    }),
  );
  const next = {
    ...props,
    game: { ...props.game, moves: Array<Ply>(...opening, { from: 'e7', to: 'e5' }) },
  };
  if (scenario === 'divergence') next.game.moves = [];
  if (scenario === 'external') next.game.moves.push({ from: 'd2', to: 'd4' });
  rerender({
    ...next,
    failed: scenario === 'access',
    game: {
      ...next.game,
      ...(scenario === 'finished' ? { outcome: { winner: null, reason: 'Tempo esgotado' } } : {}),
    },
  });
  await waitFor(() => expect(result.current.items).toHaveLength(0));
  await waitFor(() => expect(result.current.message).toMatch(/cancelada/));
  if (!['failure', 'rejection'].includes(scenario)) expect(props.submit).not.toHaveBeenCalled();
});
