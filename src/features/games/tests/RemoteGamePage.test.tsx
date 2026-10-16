import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { RemoteGamePage } from '../components/RemoteGamePage';
import type { RemoteGamesService } from '../services/remoteGames';
import type { RemoteGame } from '../model/remoteGame';
import { remoteFixture } from './remoteFixture';
import { replay } from '@/features/chess';
import type { RemotePly } from '../model/remoteGame';

let emit: (game: RemoteGame | null, synced: boolean) => void;
let fail: (error: unknown) => void;
let service: RemoteGamesService;
beforeEach(() => {
  service = {
    command: vi.fn<RemoteGamesService['command']>((value) => Promise.resolve({ id: value.id })),
    watch: vi.fn<RemoteGamesService['watch']>((_id, _uid, next, error) => {
      emit = next;
      fail = error;
      return vi.fn();
    }),
  };
});
function open(game = remoteFixture()) {
  const result = render(
    <MemoryRouter initialEntries={['/firebase/game']}>
      <Routes>
        <Route
          path="/firebase/game"
          element={<RemoteGamePage id={game.id} ownerUid="alice" service={service} />}
        />
        <Route path="/firebase" element={<p>Biblioteca</p>} />
      </Routes>
    </MemoryRouter>,
  );
  act(() => emit(game, true));
  return result;
}
it('envia intenção legal sem alterar o tabuleiro antes da confirmação e observa retomada', async () => {
  open();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'e2 peão branco' }));
  await user.click(screen.getByRole('button', { name: 'e4 vazia destino legal' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'move', revision: 0, move: { from: 'e2', to: 'e4' } }),
  );
  expect(screen.getByRole('button', { name: 'e2 peão branco' })).toBeInTheDocument();
  const game = remoteFixture({
    revision: 1,
    moves: [{ from: 'e2', to: 'e4', san: 'e4', source: 'human', at: '2026-10-16T00:00:00Z' }],
  });
  act(() => emit(game, true));
  await waitFor(() =>
    expect(service.command).toHaveBeenCalledWith({ action: 'advance', id: game.id, revision: 1 }),
  );
  act(() =>
    emit(
      { ...game, ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 } },
      true,
    ),
  );
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

it('não repete automaticamente um ciclo falho e permite tentar novamente', async () => {
  open(
    remoteFixture({
      human: 'b',
      ai: { phase: 'error', attempts: 3, error: 'Falha após três tentativas.' },
    }),
  );
  expect(service.command).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(service.command).toHaveBeenCalledTimes(1);
});

it('recarrega erro de gravação e não mantém conteúdo quando leitura é negada', async () => {
  open();
  vi.mocked(service.command).mockRejectedValue({ code: 'functions/aborted' });
  await userEvent.click(screen.getByRole('button', { name: 'Oferecer empate' }));
  expect(await screen.findByText(/A partida mudou ou/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Recarregar partida' }));
  expect(service.watch).toHaveBeenCalledTimes(2);
  act(() => fail({ code: 'permission-denied' }));
  expect(screen.getByText(/Acesso negado/)).toBeInTheDocument();
  expect(screen.queryByRole('grid')).not.toBeInTheDocument();
});

it('confirma desistência e exclusão, permite cancelar, e consulta jogo encerrado', async () => {
  const user = userEvent.setup();
  open();
  await user.click(screen.getByRole('button', { name: 'Desistir' }));
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(service.command).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Desistir' }));
  await user.click(screen.getByRole('button', { name: 'Confirmar' }));
  expect(service.command).toHaveBeenCalledWith(expect.objectContaining({ action: 'resign' }));
  act(() =>
    emit(
      remoteFixture({ status: 'finished', outcome: { winner: 'b', reason: 'Desistência' } }),
      true,
    ),
  );
  expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
    'A IA venceu',
  );
  await user.click(screen.getByRole('button', { name: 'Excluir' }));
  await user.click(screen.getByRole('button', { name: 'Confirmar' }));
  expect(await screen.findByText('Biblioteca')).toBeInTheDocument();
});

it('mostra histórico e explicação, responde empate e bloqueia edição sem servidor', async () => {
  const game = remoteFixture({ human: 'b', drawOffer: 'computer' });
  open(game);
  await userEvent.click(screen.getByRole('button', { name: 'Aceitar empate' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'answerDraw', accept: true }),
  );
  act(() =>
    emit(
      {
        ...game,
        drawOffer: null,
        moves: [
          {
            from: 'e2',
            to: 'e4',
            san: 'e4',
            source: 'ai',
            at: game.createdAt,
            explanation: 'Controla o centro.',
            model: game.model,
            thinking: 'default',
          },
        ],
      },
      false,
    ),
  );
  expect(screen.getByText('Controla o centro.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'e7 peão preto' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
});

it('mostra partida excluída e aguarda confirmação inicial sem anunciar ausência pelo cache', () => {
  open();
  act(() => emit(null, false));
  expect(screen.getByText('Carregando partida salva')).toBeInTheDocument();
  act(() => emit(null, true));
  expect(screen.getByText('Partida indisponível')).toBeInTheDocument();
});

it('retoma a vez da IA somente depois que uma reserva abandonada expira', async () => {
  vi.useFakeTimers();
  try {
    open(
      remoteFixture({
        human: 'b',
        ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 },
      }),
    );
    expect(service.command).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(271000);
    });
    expect(service.command).toHaveBeenCalledTimes(1);
    expect(service.command).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'advance', revision: 0 }),
    );
  } finally {
    vi.useRealTimers();
  }
});

it('reivindica empate com lance declarado sem executar esse lance no cliente', async () => {
  const chess = replay({ moves: [] }).chess;
  const moves: RemotePly[] = ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1'].map(
    (uci, index) => {
      const played = chess.move(uci);
      return {
        from: played.from,
        to: played.to,
        san: played.san,
        source: index % 2 ? 'human' : 'ai',
        at: '2026-10-16T00:00:00Z',
      };
    },
  );
  open(remoteFixture({ human: 'b', moves }));
  const user = userEvent.setup();
  expect(screen.getByRole('button', { name: 'Reivindicar empate' })).toBeDisabled();
  await user.selectOptions(
    screen.getByLabelText('Lance declarado para reivindicar empate'),
    'f6g8',
  );
  await user.click(screen.getByRole('button', { name: 'Reivindicar empate' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'claim', move: { from: 'f6', to: 'g8' } }),
  );
  expect(screen.getByRole('button', { name: 'f6 cavalo preto' })).toBeInTheDocument();
});
