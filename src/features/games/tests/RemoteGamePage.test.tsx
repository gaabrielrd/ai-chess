import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import { RemoteGamePage } from '../components/RemoteGamePage';
import type { RemoteGamesService } from '../services/remoteGames';
import type { RemoteGame } from '../model/remoteGame';
import { remoteFixture } from './remoteFixture';
import { AiCatalogProvider, AI_MODELS, type AiCapability } from '@/features/ai-player';
import { replay } from '@/features/chess';
import type { RemotePly } from '../model/remoteGame';

let emit: (game: RemoteGame | null, synced: boolean) => void;
let fail: (error: unknown) => void;
let service: RemoteGamesService;
beforeEach(() => {
  service = {
    read: vi.fn<RemoteGamesService['read']>(() => new Promise(() => {})),
    command: vi.fn<RemoteGamesService['command']>((value) => Promise.resolve({ id: value.id })),
    watch: vi.fn<RemoteGamesService['watch']>((_id, _uid, next, error) => {
      emit = next;
      fail = error;
      return vi.fn();
    }),
  };
});
function open(game = remoteFixture(), capabilities?: AiCapability[]) {
  vi.mocked(service.read).mockResolvedValue(game);
  const result = render(
    <MemoryRouter initialEntries={['/firebase/game']}>
      <Routes>
        <Route
          path="/firebase/game"
          element={
            capabilities ? (
              <AiCatalogProvider load={() => Promise.resolve(capabilities)}>
                <RemoteGamePage id={game.id} ownerUid="alice" service={service} />
              </AiCatalogProvider>
            ) : (
              <RemoteGamePage id={game.id} ownerUid="alice" service={service} />
            )
          }
        />
        <Route path="/firebase" element={<p>Biblioteca</p>} />
      </Routes>
    </MemoryRouter>,
  );
  act(() => emit(game, true));
  return result;
}
it('mostra o lance imediatamente e aguarda confirmação antes de iniciar a IA', async () => {
  open();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'e2 peão branco' }));
  await user.click(screen.getByRole('button', { name: 'e4 vazia destino legal' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'move', revision: 0, move: { from: 'e2', to: 'e4' } }),
  );
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
  expect(screen.getByText('Salvando operação')).toBeInTheDocument();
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
  expect(screen.queryByRole('meter')).not.toBeInTheDocument();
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

function afterHumanMove() {
  return remoteFixture({
    revision: 1,
    moves: [{ from: 'e2', to: 'e4', san: 'e4', source: 'human', at: '2026-10-16T00:00:00Z' }],
  });
}
async function moveE4() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'e2 peão branco' }));
  await user.click(screen.getByRole('button', { name: 'e4 vazia destino legal' }));
}
it('confirma jogada pelo servidor mesmo quando o listener não entrega a atualização', async () => {
  open();
  const updated = afterHumanMove();
  vi.mocked(service.read).mockResolvedValue(updated);
  await moveE4();
  await waitFor(() =>
    expect(service.command).toHaveBeenCalledWith({
      action: 'advance',
      id: updated.id,
      revision: 1,
    }),
  );
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
  expect(screen.queryByText('Salvando operação')).not.toBeInTheDocument();
  act(() => emit(remoteFixture(), false));
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
});
it('reconcilia resposta HTTP perdida sem desfazer lance já salvo nem exibir erro falso', async () => {
  open();
  vi.mocked(service.command).mockRejectedValueOnce(new Error('Resposta perdida'));
  vi.mocked(service.read).mockResolvedValue(afterHumanMove());
  await moveE4();
  await waitFor(() => expect(service.command).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
  expect(screen.queryByText(/Não foi possível confirmar/)).not.toBeInTheDocument();
});
it('reverte lance recusado, mostra erro e não chama a IA', async () => {
  open();
  vi.mocked(service.command).mockRejectedValueOnce({
    code: 'functions/failed-precondition',
    message: 'Movimento recusado.',
  });
  await moveE4();
  expect(await screen.findByText('Movimento recusado.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'e2 peão branco' })).toBeInTheDocument();
  expect(service.command).toHaveBeenCalledTimes(1);
});
it('mantém lance visível e impede duplicação enquanto a gravação está pendente', async () => {
  open();
  vi.mocked(service.command).mockImplementation(() => new Promise(() => {}));
  await moveE4();
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await userEvent.click(screen.getByRole('button', { name: 'd2 peão branco' }));
  expect(service.command).toHaveBeenCalledTimes(1);
  act(() => emit(afterHumanMove(), true));
  await waitFor(() => expect(service.command).toHaveBeenCalledTimes(2));
  expect(screen.queryByText('Salvando operação')).not.toBeInTheDocument();
});
it('recupera resposta da IA por consulta periódica antes da chamada HTTP terminar', async () => {
  vi.useFakeTimers();
  try {
    const initial = remoteFixture({ human: 'b' });
    vi.mocked(service.command).mockImplementation(() => new Promise(() => {}));
    open(initial);
    const updated = remoteFixture({
      human: 'b',
      revision: 1,
      moves: [
        {
          from: 'e2',
          to: 'e4',
          san: 'e4',
          source: 'ai',
          at: initial.createdAt,
          model: initial.model,
          thinking: 'default',
          explanation: 'Controla o centro.',
        },
      ],
    });
    vi.mocked(service.read).mockResolvedValue(updated);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent('Sua vez');
    expect(screen.getByRole('button', { name: 'e7 peão preto' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    expect(service.command).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
it('atualiza ao voltar para a janela e cancela consultas ao sair da tela', async () => {
  const view = open();
  vi.mocked(service.read).mockResolvedValue(afterHumanMove());
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
    await Promise.resolve();
  });
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toBeInTheDocument();
  view.unmount();
  vi.mocked(service.read).mockClear();
  window.dispatchEvent(new Event('focus'));
  expect(service.read).not.toHaveBeenCalled();
});

it('permite o próximo turno mesmo com a chamada antiga aberta e ignora sua falha tardia', async () => {
  let rejectOld!: (failure: unknown) => void;
  vi.mocked(service.command).mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        rejectOld = reject;
      }),
  );
  const initial = remoteFixture({ human: 'b' });
  open(initial);
  const first = remoteFixture({
    human: 'b',
    revision: 1,
    moves: [
      {
        from: 'e2',
        to: 'e4',
        san: 'e4',
        source: 'ai',
        at: initial.createdAt,
        model: initial.model,
        thinking: 'default',
        explanation: 'Centro.',
      },
    ],
  });
  act(() => emit(first, true));
  const next = {
    ...first,
    revision: 2,
    moves: [
      ...first.moves,
      {
        from: 'e7' as const,
        to: 'e5' as const,
        san: 'e5',
        source: 'human' as const,
        at: first.createdAt,
      },
    ],
  };
  vi.mocked(service.read).mockResolvedValue(next);
  vi.mocked(service.command).mockImplementation((value) =>
    value.action === 'advance' ? new Promise(() => {}) : Promise.resolve({ id: value.id }),
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'e7 peão preto' }));
  await user.click(screen.getByRole('button', { name: 'e5 vazia destino legal' }));
  await waitFor(() =>
    expect(service.command).toHaveBeenCalledWith({ action: 'advance', id: next.id, revision: 2 }),
  );
  await act(async () => {
    rejectOld(new Error('Timeout antigo'));
    await Promise.resolve();
  });
  expect(screen.queryByText(/Não foi possível confirmar/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'e5 peão preto' })).toBeInTheDocument();
  act(() => emit({ ...next, ai: { phase: 'error', attempts: 3, error: 'Modelo falhou.' } }, true));
  expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled();
});

it('configura a próxima IA durante geração e mantém o histórico do modelo anterior', async () => {
  const game = remoteFixture({
    human: 'b',
    ai: {
      phase: 'thinking',
      attempts: 1,
      leaseUntil: Date.now() + 270000,
      model: 'gemini-3.5-flash-lite',
      thinking: 'default',
    },
  });
  const capabilities = AI_MODELS.flatMap(({ model, levels }) =>
    levels.map((thinking) => ({ model, thinking, available: true, validatedAt: game.createdAt })),
  );
  open(game, capabilities);
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
  const user = userEvent.setup();
  await user.click(screen.getByText('Configurar IA'));
  await user.selectOptions(screen.getByLabelText('Modelo da IA'), 'gemini-4-argon');
  await user.selectOptions(screen.getByLabelText('Raciocínio da IA'), 'high');
  const next = { ...game, model: 'gemini-4-argon', thinking: 'high' as const, settingsRevision: 1 };
  vi.mocked(service.read).mockResolvedValue(next);
  await user.click(screen.getByRole('button', { name: 'Aplicar na próxima chamada' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({
      action: 'configure',
      model: 'gemini-4-argon',
      thinking: 'high',
      settingsRevision: 0,
      revision: 0,
    }),
  );
  await waitFor(() =>
    expect(screen.getByText(/Próxima chamada: Gemini 4 Argon/)).toBeInTheDocument(),
  );
  expect(screen.getByText(/Em andamento: Gemini 3.5 Flash-Lite/)).toBeInTheDocument();
  act(() => emit(game, false));
  expect(screen.getByText(/Próxima chamada: Gemini 4 Argon/)).toBeInTheDocument();
  act(() =>
    emit(
      {
        ...next,
        revision: 1,
        ai: { phase: 'idle', attempts: 0 },
        moves: [
          {
            from: 'e2',
            to: 'e4',
            san: 'e4',
            source: 'ai',
            at: game.createdAt,
            model: game.model,
            thinking: game.thinking,
            explanation: 'Centro.',
          },
        ],
      },
      true,
    ),
  );
  expect(screen.getByText('Gemini 3.5 Flash-Lite · Padrão do modelo')).toBeInTheDocument();
});

it.each(['w', 'b'] as const)(
  'avalia a posição exibida com humano %s sem comandar jogadas extras',
  async (human) => {
    open(
      remoteFixture({
        human,
        ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 },
      }),
    );
    const meter = screen.getByRole('meter', { name: 'Vantagem das brancas' });
    await waitFor(() => expect(meter).toHaveAttribute('aria-busy', 'false'));
    expect(meter).toHaveAttribute('data-white-at', human === 'w' ? 'bottom' : 'top');
    expect(service.command).not.toHaveBeenCalled();
    const chess = replay({ moves: [] }).chess;
    const moves: RemotePly[] = ['e2e4', 'd7d5', 'e4d5', 'g8f6'].map((uci) => {
      const move = chess.move(uci);
      return {
        from: move.from,
        to: move.to,
        san: move.san,
        source: move.color === human ? 'human' : 'ai',
        at: '2026-10-16T00:00:00Z',
      };
    });
    act(() =>
      emit(
        remoteFixture({
          human,
          revision: 4,
          moves,
          ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 },
        }),
        true,
      ),
    );
    const updated = screen.getByRole('meter');
    await waitFor(() => expect(updated).toHaveAttribute('aria-busy', 'false'));
    expect(Number(updated.getAttribute('aria-valuenow'))).toBeGreaterThan(0.2);
    expect(updated.getAttribute('aria-valuetext')).toContain(
      human === 'w' ? 'Brancas (você)' : 'Brancas (IA)',
    );
    expect(service.command).not.toHaveBeenCalled();
    act(() =>
      emit(
        remoteFixture({
          human,
          revision: 5,
          moves,
          status: 'finished',
          outcome: { winner: null, reason: 'Empate acordado' },
        }),
        true,
      ),
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuetext', 'Empate: Empate acordado');
  },
);
