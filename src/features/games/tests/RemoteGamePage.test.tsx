import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RemoteGamePage } from '../components/RemoteGamePage';
import type { RemoteGamesService } from '../services/remoteGames';
import type { RemoteGame } from '../model/remoteGame';
import { remoteFixture } from './remoteFixture';
import {
  AiCatalogProvider,
  AI_MODELS,
  analyzePosition,
  type AiCapability,
} from '@/features/ai-player';
import { replay } from '@/features/chess';
import type { RemotePly } from '../model/remoteGame';

let emit: (game: RemoteGame | null, synced: boolean) => void;
let fail: (error: unknown) => void;
let service: RemoteGamesService;
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => {
  // jsdom has no worker runtime. Use the short real analyzer at this browser boundary;
  // the dedicated service/worker tests and Chromium exercise the progressive lifecycle.
  vi.stubGlobal(
    'Worker',
    class {
      onmessage: ((event: MessageEvent) => void) | null = null;
      private controller = new AbortController();
      postMessage(request: { type: string; position: Parameters<typeof analyzePosition>[0] }) {
        if (request.type !== 'start') return;
        void analyzePosition(request.position, this.controller.signal)
          .then((evaluation) => {
            if (this.controller.signal.aborted) return;
            this.onmessage?.(
              new MessageEvent('message', {
                data: { type: 'progress', progress: { evaluation, depth: 2 } },
              }),
            );
            this.onmessage?.(new MessageEvent('message', { data: { type: 'done' } }));
          })
          .catch(() => {});
      }
      terminate() {
        this.controller.abort();
      }
    },
  );
  // jsdom has no top layer; actual popover positioning and Escape are covered in Chromium.
  HTMLElement.prototype.showPopover = function () {
    this.style.display = 'block';
  };
  HTMLElement.prototype.hidePopover = function () {
    this.style.display = 'none';
  };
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
  expect(screen.getByText('Salvando…')).toBeInTheDocument();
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
  // After confirmation the opponent's turn allows planning, without sending a move.
  expect(screen.getByRole('button', { name: 'e4 peão branco' })).toHaveAttribute(
    'aria-disabled',
    'false',
  );
});

it('pré-movimento aguarda posição confirmada e não duplica com listener ou HTTP atrasado', async () => {
  const user = userEvent.setup();
  const game = remoteFixture({
    human: 'b',
    ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 },
  });
  open(game);
  await user.click(screen.getByRole('button', { name: 'e7 peão preto' }));
  await user.click(screen.getByRole('button', { name: 'e5 vazia destino de pré-movimento' }));
  await user.click(screen.getByRole('button', { name: 'e5 peão preto pré-movimentos 1' }));
  await user.click(screen.getByRole('button', { name: 'e4 vazia destino de pré-movimento' }));
  expect(service.command).not.toHaveBeenCalled();
  const next = {
    ...game,
    revision: 1,
    ai: { phase: 'idle' as const, attempts: 0 },
    moves: [
      {
        from: 'g1' as const,
        to: 'f3' as const,
        san: 'Nf3',
        source: 'ai' as const,
        at: game.createdAt,
      },
    ],
  };
  act(() => emit(next, false));
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(service.command).not.toHaveBeenCalled();
  vi.mocked(service.command).mockImplementation(() => new Promise(() => {}));
  act(() => emit(next, true));
  await waitFor(() =>
    expect(service.command).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'move', revision: 1, move: { from: 'e7', to: 'e5' } }),
    ),
  );
  act(() => emit(next, true));
  expect(
    vi.mocked(service.command).mock.calls.filter(([command]) => command.action === 'move'),
  ).toHaveLength(1);
  const saved = {
    ...next,
    revision: 2,
    moves: [
      ...next.moves,
      {
        from: 'e7' as const,
        to: 'e5' as const,
        san: 'e5',
        source: 'human' as const,
        at: game.createdAt,
      },
    ],
  };
  act(() => emit(saved, true));
  await waitFor(() =>
    expect(screen.getByRole('status', { name: 'Pré-movimentos' })).toHaveTextContent('1 na fila'),
  );
  act(() => emit(next, true));
  expect(
    vi.mocked(service.command).mock.calls.filter(([command]) => command.action === 'move'),
  ).toHaveLength(1);
  await user.click(screen.getByRole('link', { name: 'Voltar aos jogos' }));
  await user.keyboard('{Escape}');
  expect(screen.getByText('Biblioteca')).toBeInTheDocument();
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
  await userEvent.click(screen.getByRole('button', { name: 'Enviar oferta' }));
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
  await userEvent.hover(screen.getByRole('button', { name: /1: e4, IA — justificativa/ }));
  expect(screen.getByRole('tooltip')).toHaveTextContent('Controla o centro.');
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
  expect(screen.queryByText('Salvando…')).not.toBeInTheDocument();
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
  expect(screen.queryByText('Salvando…')).not.toBeInTheDocument();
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
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^Configurar IA:/ }));
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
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
    expect(screen.queryByRole('dialog', { name: 'Configurar IA' })).not.toBeInTheDocument(),
  );
  await user.click(screen.getByRole('button', { name: /^Configurar IA:/ }));
  expect(screen.getByText(/Próxima chamada: Gemini 4 Argon/)).toBeInTheDocument();
  expect(screen.getByText(/Em andamento: Gemini 3.5 Flash-Lite/)).toBeInTheDocument();
  act(() => emit(game, false));
  expect(screen.getByText(/Próxima chamada: Gemini 4 Argon/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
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
  await user.hover(screen.getByRole('button', { name: /1: e4, IA — justificativa/ }));
  expect(screen.getByRole('tooltip')).toHaveTextContent('Gemini 3.5 Flash-Lite · Padrão do modelo');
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
    await waitFor(() => expect(meter).toHaveAttribute('aria-busy', 'false'), { timeout: 3000 });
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
    // O analisador curto pode consumir 1,2 s; a espera padrão da RTL é de 1 s.
    await waitFor(() => expect(updated).toHaveAttribute('aria-busy', 'false'), { timeout: 3000 });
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

it('cancelar oferta não envia comando; fechar oferta recebida preserva e permite reabrir', async () => {
  open();
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(service.command).not.toHaveBeenCalled();
  act(() => emit(remoteFixture({ drawOffer: 'computer', computerOfferedAt: 0 }), true));
  expect(screen.getByRole('dialog', { name: 'A IA propôs empate' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Fechar diálogo' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(service.command).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Ver oferta de empate' }));
  await user.click(screen.getByRole('button', { name: 'Recusar empate' }));
  expect(service.command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'answerDraw', accept: false }),
  );
});

it('bloqueia envio e fechamento duplicados durante a oferta; falha permanece recuperável', async () => {
  open();
  const user = userEvent.setup();
  let reject!: (error: unknown) => void;
  vi.mocked(service.command).mockImplementation(
    () =>
      new Promise((_resolve, failure) => {
        reject = failure;
      }),
  );
  await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
  await user.click(screen.getByRole('button', { name: 'Enviar oferta' }));
  expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Fechar diálogo' })).toBeDisabled();
  await act(async () => {
    reject(new Error('Sem conexão'));
    await Promise.resolve();
  });
  expect(await screen.findByText(/Não foi possível concluir a oferta/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeEnabled();
  expect(screen.getByRole('status', { name: 'Salvamento' })).not.toHaveTextContent('Salvo');
  expect(screen.getByRole('button', { name: 'Enviar oferta' })).toBeEnabled();
  vi.mocked(service.command).mockResolvedValue({ id: remoteFixture().id });
  vi.mocked(service.read).mockResolvedValue(remoteFixture({ revision: 1, drawOffer: 'human' }));
  await user.click(screen.getByRole('button', { name: 'Enviar oferta' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
    'Aguardando resposta à oferta',
  );
});

it('cancelar configuração descarta o rascunho e falha de salvamento aparece no modal', async () => {
  const game = remoteFixture();
  const capabilities = AI_MODELS.flatMap(({ model, levels }) =>
    levels.map((thinking) => ({ model, thinking, available: true, validatedAt: game.createdAt })),
  );
  open(game, capabilities);
  const user = userEvent.setup();
  const trigger = screen.getByRole('button', { name: /^Configurar IA:/ });
  await user.click(trigger);
  await user.selectOptions(screen.getByLabelText('Modelo da IA'), 'gemini-4-argon');
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(service.command).not.toHaveBeenCalled();
  await user.click(trigger);
  expect(screen.getByLabelText('Modelo da IA')).toHaveValue(game.model);
  await user.selectOptions(screen.getByLabelText('Modelo da IA'), 'gemini-4-argon');
  let reject!: (error: unknown) => void;
  vi.mocked(service.command).mockImplementation(
    () =>
      new Promise((_resolve, failure) => {
        reject = failure;
      }),
  );
  await user.click(screen.getByRole('button', { name: 'Aplicar na próxima chamada' }));
  expect(screen.getByRole('button', { name: 'Fechar diálogo' })).toBeDisabled();
  await act(async () => {
    reject(new Error('Sem conexão'));
    await Promise.resolve();
  });
  expect(screen.getByRole('dialog', { name: 'Configurar IA' })).toHaveTextContent(
    'Não foi possível confirmar a operação',
  );
  expect(screen.getByRole('button', { name: 'Aplicar na próxima chamada' })).toBeEnabled();
  vi.mocked(service.command).mockResolvedValue({ id: game.id });
  vi.mocked(service.read).mockResolvedValue({
    ...game,
    model: 'gemini-4-argon',
    settingsRevision: 1,
  });
  await user.click(screen.getByRole('button', { name: 'Aplicar na próxima chamada' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('tooltip responde a foco, Escape, clique e saída; lance sem justificativa não cria botão', async () => {
  const initial = remoteFixture({ human: 'b' });
  const game = {
    ...initial,
    revision: 1,
    moves: [
      {
        from: 'e2',
        to: 'e4',
        san: 'e4',
        source: 'ai',
        at: initial.createdAt,
        explanation: 'Centro.',
      } as RemotePly,
    ],
  };
  open(game);
  const user = userEvent.setup();
  const move = screen.getByRole('button', { name: /1: e4, IA — justificativa/ });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  act(() => move.focus());
  expect(screen.getByRole('tooltip')).toHaveTextContent('Centro.');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  await user.click(move);
  expect(screen.getByRole('tooltip')).toHaveTextContent('Centro.');
  await user.unhover(move);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  act(() =>
    emit({ ...game, revision: 2, moves: [{ ...game.moves[0]!, explanation: undefined }] }, true),
  );
  expect(screen.queryByRole('button', { name: /justificativa/ })).not.toBeInTheDocument();
  expect(screen.getByLabelText('1: e4, IA')).toBeInTheDocument();
});

it('oferta recebida aguarda fechamento da configuração, sem empilhar modais', async () => {
  const game = remoteFixture();
  open(game);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^Configurar IA:/ }));
  act(() => emit({ ...game, drawOffer: 'computer', computerOfferedAt: 0 }, true));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(screen.getByRole('dialog', { name: 'Configurar IA' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.getByRole('dialog', { name: 'A IA propôs empate' })).toBeInTheDocument();
});

it('atualiza capturas ao receber a posição e preserva a atribuição com humano de pretas', () => {
  open(remoteFixture({ human: 'b', ai: { phase: 'error', attempts: 3 } }));
  const chess = replay({ moves: [] }).chess;
  const moves: RemotePly[] = ['e2e4', 'd7d5', 'e4d5', 'd8d5'].map((uci) => {
    const move = chess.move(uci);
    return {
      from: move.from,
      to: move.to,
      san: move.san,
      at: remoteFixture().createdAt,
      source: move.color === 'b' ? 'human' : 'ai',
    };
  });
  act(() =>
    emit(
      remoteFixture({ human: 'b', revision: 4, moves, ai: { phase: 'error', attempts: 3 } }),
      true,
    ),
  );
  const yours = screen.getByRole('list', { name: 'Peças capturadas por Você' });
  const theirs = screen.getByRole('list', { name: 'Peças capturadas por Gemini' });
  expect(yours.querySelector('li')).toHaveAttribute('aria-label', 'peão branco');
  expect(theirs.querySelector('li')).toHaveAttribute('aria-label', 'peão preto');
});

it('relógio solicita expiração ao servidor e aguarda resultado confirmado', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000000);
    const game = remoteFixture({
      clock: {
        preset: '1+0',
        remaining: { w: 60000, b: 60000 },
        active: 'w',
        startedAt: Date.now(),
      },
    });
    open(game);
    let resolve!: (value: { id: string }) => void;
    vi.mocked(service.command).mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    expect(
      screen.getByRole('timer', { name: /Tempo das brancas: 1:00, em andamento/ }),
    ).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(service.command).toHaveBeenCalledWith({ action: 'reconcile', id: game.id, revision: 0 });
    expect(screen.getByRole('status', { name: 'Estado da partida' })).not.toHaveTextContent(
      'Tempo esgotado',
    );
    const ended = {
      ...game,
      revision: 1,
      status: 'finished' as const,
      outcome: { winner: 'b' as const, reason: 'Tempo esgotado' },
      clock: { ...game.clock!, remaining: { w: 0, b: 60000 }, active: null },
    };
    vi.mocked(service.read).mockResolvedValue(ended);
    await act(async () => {
      resolve({ id: game.id });
      await Promise.resolve();
    });
    expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
      'Tempo esgotado',
    );
    expect(screen.getByRole('timer', { name: 'Tempo das brancas: 0:00' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desistir' })).toBeDisabled();
  } finally {
    vi.useRealTimers();
  }
});
