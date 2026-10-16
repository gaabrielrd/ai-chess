import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { randomDrawDecision, engineMove } from '@/features/ai-player';
import { LocalGamesPage } from '../components/LocalGamesPage';
import { newGame, moveGame, offerDraw, resign, type LocalGame } from '../model/localGame';
import {
  createLocalRepository,
  LOCAL_GAMES_KEY,
  type LocalRepository,
} from '../services/localRepository';

vi.mock('@/features/ai-player', async (original) => {
  const actual = await original<typeof import('@/features/ai-player')>();
  return {
    ...actual,
    // A barra tem suíte própria; Chromium cobre sua integração real.
    EvaluationBar: () => null,
    randomDrawDecision: vi.fn(() => false),
    engineMove: vi.fn(actual.engineMove),
  };
});
function repo() {
  return createLocalRepository(localStorage, (task) => Promise.resolve().then(task));
}
function open(repository: LocalRepository, path = '/local') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/local" element={<LocalGamesPage repository={repository} />} />
        <Route path="/local/:gameId" element={<LocalGamesPage repository={repository} />} />
        <Route path="/" element={<p>Início</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
async function seed(game: LocalGame) {
  const repository = repo();
  const saved = await repository.save(game, null);
  return { repository, game: saved };
}
beforeEach(() => {
  localStorage.clear();
  vi.mocked(engineMove).mockClear();
  vi.mocked(randomDrawDecision).mockReset().mockReturnValue(false);
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

describe('jornada local', () => {
  it('enfileira várias jogadas de pretas e salva somente uma por turno', async () => {
    const user = userEvent.setup();
    let respond: ((move: { from: 'e2'; to: 'e4' }) => void) | undefined;
    vi.mocked(engineMove).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          respond = resolve;
        }),
    );
    vi.mocked(engineMove).mockImplementation(() => new Promise(() => {}));
    const { repository, game } = await seed(newGame('b'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'e7 peão preto' }));
    await user.click(screen.getByRole('button', { name: 'e5 vazia destino de pré-movimento' }));
    await user.click(screen.getByRole('button', { name: 'e5 peão preto pré-movimentos 1' }));
    await user.click(screen.getByRole('button', { name: 'e4 vazia destino de pré-movimento' }));
    expect(screen.getByRole('status', { name: 'Pré-movimentos' })).toHaveTextContent('2 na fila');
    expect(repository.list()[0]!.moves).toHaveLength(0);
    await waitFor(() => expect(respond).toBeDefined());
    act(() => respond!({ from: 'e2', to: 'e4' }));
    await waitFor(() => expect(repository.list()[0]!.moves).toHaveLength(2));
    expect(repository.list()[0]!.moves[1]).toMatchObject({ from: 'e7', to: 'e5', source: 'human' });
    expect(screen.getByRole('status', { name: 'Pré-movimentos' })).toHaveTextContent('1 na fila');
    await user.click(screen.getByRole('button', { name: 'Limpar fila (Esc)' }));
    expect(screen.getByRole('status', { name: 'Pré-movimentos' })).toHaveTextContent('limpa');
    expect(repository.list()[0]!.moves).toHaveLength(2);
    vi.mocked(engineMove).mockImplementation(
      (await vi.importActual<typeof import('@/features/ai-player')>('@/features/ai-player'))
        .engineMove,
    );
  });

  it('mostra a posição salva ao passar sobre um jogo sem alterar o armazenamento', async () => {
    const { repository } = await seed(moveGame(newGame('w'), { from: 'e2', to: 'e4' }, 'human'));
    open(repository);
    const before = localStorage.getItem(LOCAL_GAMES_KEY);
    fireEvent.mouseEnter(screen.getByRole('link', { name: /Partida de/ }));
    expect(await screen.findByRole('img')).toHaveAccessibleName(/e4: peão branco/);
    expect(localStorage.getItem(LOCAL_GAMES_KEY)).toBe(before);
    expect(engineMove).not.toHaveBeenCalled();
  });
  it('cria, joga, recebe resposta, mantém histórico e volta à lista', async () => {
    const user = userEvent.setup();
    const repository = repo();
    open(repository);
    expect(screen.getByText('Nenhum jogo local')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nova partida' }));
    expect(screen.getByLabelText('Dificuldade')).toHaveValue('medium');
    await user.selectOptions(screen.getByLabelText('Dificuldade'), 'hard');
    await user.selectOptions(screen.getByLabelText('Sua cor'), 'random');
    await user.selectOptions(screen.getByLabelText('Sua cor'), 'w');
    await user.click(screen.getByRole('button', { name: 'Começar jogo local' }));
    await user.click(await screen.findByRole('button', { name: 'e2 peão branco' }));
    await user.click(screen.getByRole('button', { name: 'e4 vazia destino legal' }));
    await waitFor(() => expect(repository.list()[0]?.moves).toHaveLength(2), { timeout: 5000 });
    expect(repository.list()[0]?.difficulty).toBe('hard');
    expect(screen.getByText('Motor · Difícil')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Salvamento' })).toHaveTextContent('Salvo');
    expect(screen.queryByText('Teclado e modo local')).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Voltar aos jogos locais' }));
    const savedLink = await screen.findByRole('link', { name: /Partida de.*Difícil/ });
    await user.click(savedLink);
    expect(screen.getByText('Motor · Difícil')).toBeInTheDocument();
    expect(repository.list()[0]?.moves).toHaveLength(2);
  });
  it('abre criação em modal e cancela sem alterar jogos salvos', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(resign(newGame('w')));
    open(repository);
    expect(screen.getByText('Partidas locais')).toBeInTheDocument();
    expect(screen.queryByLabelText('Dificuldade')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nova partida' }));
    expect(screen.getByRole('dialog', { name: 'Nova partida local' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Dificuldade'), 'hard');
    fireEvent(
      screen.getByRole('dialog', { name: 'Nova partida local' }),
      new Event('cancel', { cancelable: true }),
    );
    expect(screen.queryByRole('dialog', { name: 'Nova partida local' })).not.toBeInTheDocument();
    expect(repository.list()).toEqual([game]);
  });
  it('bloqueia fechamento e duplicação enquanto salva nova partida', async () => {
    const user = userEvent.setup();
    const repository = repo();
    let release!: () => void;
    const actualSave = repository.save;
    const save = vi.spyOn(repository, 'save').mockImplementation(async (...args) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return actualSave(...args);
    });
    open(repository);
    await user.click(screen.getByRole('button', { name: 'Nova partida' }));
    await user.click(screen.getByRole('button', { name: 'Começar jogo local' }));
    const dialog = screen.getByRole('dialog', { name: 'Nova partida local' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog', { name: 'Nova partida local' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criando partida…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Fechar diálogo' })).toBeDisabled();
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => {
      release();
      await Promise.resolve();
    });
    expect(await screen.findByRole('group', { name: 'Tabuleiro de xadrez' })).toBeInTheDocument();
    expect(repository.list()).toHaveLength(1);
  });
  it('cancela busca ao sair sem persistir sua resposta', async () => {
    const user = userEvent.setup();
    let resolveMove!: (move: { from: 'e2'; to: 'e4' }) => void;
    vi.mocked(engineMove).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveMove = resolve;
        }),
    );
    const { repository, game } = await seed(newGame('b'));
    open(repository, `/local/${game.id}`);
    await waitFor(() => expect(engineMove).toHaveBeenCalled());
    expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
      'Computador pensando…',
    );
    expect(screen.getByRole('status', { name: 'Salvamento' })).toHaveTextContent('Salvo');
    const signal = vi.mocked(engineMove).mock.calls[0]![2]!;
    await user.click(screen.getByRole('link', { name: 'Voltar aos jogos locais' }));
    expect(signal.aborted).toBe(true);
    await act(async () => {
      resolveMove({ from: 'e2', to: 'e4' });
      await Promise.resolve();
    });
    expect(repository.list()[0]?.moves).toHaveLength(0);
  });
  it('mostra erro recuperável do motor sem mover peças', async () => {
    vi.mocked(engineMove).mockRejectedValueOnce(new Error('Falha do motor local'));
    const { repository, game } = await seed(newGame('b'));
    open(repository, `/local/${game.id}`);
    expect(await screen.findByText('Falha do motor local')).toBeInTheDocument();
    expect(repository.list()[0]?.moves).toHaveLength(0);
  });
  it('confirma desistência e consulta resultado ao reabrir', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('w'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Desistir' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(repository.list()[0]?.outcome).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Desistir' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
        'Desistência',
      ),
    );
    expect(screen.getByRole('button', { name: 'Desistir' })).toBeDisabled();
  });
  it('exclui somente após confirmação', async () => {
    const user = userEvent.setup();
    const { repository } = await seed(resign(newGame('w')));
    open(repository);
    await user.click(screen.getByRole('button', { name: /Excluir partida/ }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Nenhum jogo local')).toBeInTheDocument();
    expect(repository.list()).toHaveLength(0);
  });
  it('recebe recusa e aceitação do oponente às propostas do humano', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('w'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
    await user.click(screen.getByRole('button', { name: 'Enviar oferta' }));
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
        'Sua vez',
      ),
    );
    await waitFor(() => expect(repository.list()[0]?.message).toContain('Empate recusado'));
    expect(repository.list()[0]?.moves).toHaveLength(0);
    vi.mocked(randomDrawDecision).mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
    await user.click(screen.getByRole('button', { name: 'Enviar oferta' }));
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
        'Empate acordado',
      ),
    );
  });
  it('recebe proposta do computador, recusa e ele joga sem repetir a oferta', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('b'));
    vi.mocked(randomDrawDecision).mockReturnValue(true);
    open(repository, `/local/${game.id}`);
    await user.click(await screen.findByRole('button', { name: 'Recusar empate' }));
    await waitFor(() => expect(repository.list()[0]?.moves).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Aceitar empate' })).not.toBeInTheDocument();
  });
  it('aceita proposta do computador persistida e encerra', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(offerDraw(newGame('b'), 'computer'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Aceitar empate' }));
    await waitFor(() => expect(repository.list()[0]?.outcome?.reason).toBe('Empate acordado'));
  });
  it('cancela oferta sem gravar e fecha/reabre oferta recebida sem responder', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('w'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(repository.list()[0]).toEqual(game);
    await act(async () => {
      await repository.save(
        { ...game, human: 'b', drawOffer: 'computer', computerOfferedAt: 0 },
        game.revision,
      );
      window.dispatchEvent(new StorageEvent('storage', { key: LOCAL_GAMES_KEY }));
    });
    const dialog = screen.getByRole('dialog', { name: 'O computador propôs empate' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(repository.list()[0]?.drawOffer).toBe('computer');
    await user.click(screen.getByRole('button', { name: 'Ver oferta de empate' }));
    expect(screen.getByRole('dialog', { name: 'O computador propôs empate' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aceitar empate' }));
    await waitFor(() => expect(repository.list()[0]?.outcome?.reason).toBe('Empate acordado'));
  });
  it('mantém oferta aberta ao falhar, bloqueia duplicação e recupera sem perder a posição', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('w'));
    let reject!: (error: Error) => void;
    const save = vi.spyOn(repository, 'save').mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Oferecer empate' }));
    await user.click(screen.getByRole('button', { name: 'Enviar oferta' }));
    const dialog = screen.getByRole('dialog', { name: 'Oferecer empate?' });
    expect(within(dialog).getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Fechar diálogo' })).toBeDisabled();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Salvamento' })).toHaveTextContent('Salvando…');
    await act(async () => {
      reject(new Error('Sem espaço'));
      await Promise.resolve();
    });
    expect(within(dialog).getByText('Sem espaço')).toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(1);
    expect(repository.list()[0]).toEqual(game);
    await user.click(within(dialog).getByRole('button', { name: 'Recarregar jogos' }));
    await user.click(within(dialog).getByRole('button', { name: 'Enviar oferta' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(repository.list()[0]?.message).toContain('Empate recusado'));
  });
  it('exclui pelo painel da partida e retorna à biblioteca apenas após salvar', async () => {
    const user = userEvent.setup();
    const { repository, game } = await seed(newGame('w'));
    open(repository, `/local/${game.id}`);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(repository.list()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Nenhum jogo local')).toBeInTheDocument();
    expect(repository.list()).toHaveLength(0);
  });
  it('reivindica empate atual e com lance declarado', async () => {
    const user = userEvent.setup();
    const current = await seed({
      ...newGame('w'),
      initialFen: '4k3/8/8/8/8/8/8/R3K3 w - - 100 80',
    });
    const view = open(current.repository, `/local/${current.game.id}`);
    await user.click(screen.getByRole('button', { name: 'Reivindicar empate' }));
    await waitFor(() =>
      expect(current.repository.list()[0]?.outcome?.reason).toBe('Empate reivindicado'),
    );
    view.unmount();
    localStorage.clear();
    const next = await seed({ ...newGame('w'), initialFen: '4k3/8/8/8/8/8/8/R3K3 w - - 99 80' });
    open(next.repository, `/local/${next.game.id}`);
    const select = screen.getByLabelText('Lance declarado para reivindicar empate');
    const option = within(select).getAllByRole('option')[1] as HTMLOptionElement;
    await user.selectOptions(select, option.value);
    await user.click(screen.getByRole('button', { name: 'Reivindicar empate' }));
    await waitFor(() => expect(next.repository.list()[0]?.outcome).not.toBeNull());
  });
  it('computador reivindica empate em vez de jogar', async () => {
    const { repository, game } = await seed({
      ...newGame('b'),
      initialFen: '4k3/8/8/8/8/8/8/R3K3 w - - 100 80',
    });
    open(repository, `/local/${game.id}`);
    await waitFor(() => expect(repository.list()[0]?.outcome?.reason).toBe('Empate reivindicado'));
  });
  it('restaura alterações de outra aba e mostra xeque', async () => {
    const { repository, game } = await seed(newGame('w'));
    open(repository, `/local/${game.id}`);
    await act(async () => {
      await repository.save(
        { ...game, initialFen: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1' },
        game.revision,
      );
      window.dispatchEvent(new StorageEvent('storage', { key: LOCAL_GAMES_KEY }));
    });
    expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
      'Sua vez · Xeque!',
    );
    fireEvent(window, new StorageEvent('storage', { key: 'irrelevante' }));
    fireEvent(window, new StorageEvent('storage', { key: null }));
  });
  it('preserva dados corrompidos e permite recuperar após correção externa', async () => {
    const user = userEvent.setup();
    localStorage.setItem(LOCAL_GAMES_KEY, '{');
    open(repo());
    expect(screen.getByText(/Dados locais inválidos/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nova partida' }));
    expect(screen.getByRole('button', { name: 'Começar jogo local' })).toBeDisabled();
    localStorage.removeItem(LOCAL_GAMES_KEY);
    await user.click(screen.getByRole('button', { name: 'Recarregar jogos' }));
    expect(screen.getByRole('button', { name: 'Começar jogo local' })).toBeEnabled();
  });
  it('mostra erro de gravação e não navega após criação falha', async () => {
    const user = userEvent.setup();
    const repository = repo();
    vi.spyOn(repository, 'save').mockRejectedValue(new Error('Sem espaço'));
    open(repository);
    await user.click(screen.getByRole('button', { name: 'Nova partida' }));
    await user.click(screen.getByRole('button', { name: 'Começar jogo local' }));
    expect(await screen.findByText('Sem espaço')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Tabuleiro de xadrez' })).not.toBeInTheDocument();
  });
  it('não confirma exclusão que falha', async () => {
    const user = userEvent.setup();
    const { repository } = await seed(newGame('w'));
    vi.spyOn(repository, 'remove').mockRejectedValue(new Error('Falha ao excluir'));
    open(repository);
    await user.click(screen.getByRole('button', { name: /Excluir partida/ }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Falha ao excluir')).toBeInTheDocument();
    expect(repository.list()).toHaveLength(1);
  });
  it('explica link para partida ausente', () => {
    open(repo(), '/local/ausente');
    expect(screen.getByText('Partida não encontrada')).toBeInTheDocument();
  });
});

it('seleciona preset na criação e cada novo diálogo começa sem controle de tempo', async () => {
  const user = userEvent.setup();
  const repository = repo();
  open(repository);
  await user.click(screen.getByRole('button', { name: 'Nova partida' }));
  expect(screen.getByLabelText('Controle de tempo')).toHaveValue('none');
  await user.selectOptions(screen.getByLabelText('Controle de tempo'), '3+2');
  fireEvent(
    screen.getByRole('dialog', { name: 'Nova partida local' }),
    new Event('cancel', { cancelable: true }),
  );
  await user.click(screen.getByRole('button', { name: 'Nova partida' }));
  expect(screen.getByLabelText('Controle de tempo')).toHaveValue('none');
  await user.selectOptions(screen.getByLabelText('Controle de tempo'), '3+2');
  await user.click(screen.getByRole('button', { name: 'Começar jogo local' }));
  expect(
    await screen.findByRole('timer', { name: /Tempo das brancas: 3:00, em andamento/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole('timer', { name: 'Tempo das pretas: 3:00' })).toBeInTheDocument();
  expect(repository.list()[0]?.clock?.preset).toBe('3+2');
});

it('promoção não pausa e o prazo encerra a partida sem gravar um lance', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000000);
    const { repository, game } = await seed({
      ...newGame('w', Math.random, 'medium', '1+0'),
      initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
    });
    const view = open(repository, `/local/${game.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'a7 peão branco' }));
    fireEvent.click(screen.getByRole('button', { name: 'a8 vazia destino legal' }));
    expect(screen.getByRole('dialog', { name: 'Escolha a promoção' })).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60000);
    });
    expect(repository.list()[0]?.outcome?.reason).toBe('Tempo esgotado');
    expect(repository.list()[0]?.moves).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'dama' })).toBeDisabled();
    expect(screen.getByRole('timer', { name: 'Tempo das brancas: 0:00' })).toBeInTheDocument();
    view.unmount();
    open(repository, `/local/${game.id}`);
    expect(screen.getByRole('status', { name: 'Estado da partida' })).toHaveTextContent(
      'Tempo esgotado',
    );
  } finally {
    vi.useRealTimers();
  }
});

it('reconcilia jogos expirados na biblioteca sem precisar abrir o tabuleiro', async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(1000000);
    const { repository } = await seed(newGame('w', Math.random, 'medium', '1+0'));
    vi.setSystemTime(1060001);
    open(repository);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(screen.getByRole('link', { name: /Partida de.*Tempo esgotado/ })).toBeInTheDocument();
    expect(repository.list()[0]?.revision).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});
