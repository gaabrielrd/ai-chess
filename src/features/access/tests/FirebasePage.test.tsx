import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebasePage } from '../components/FirebasePage';
import { AccessProvider } from '../components/AccessProvider';
import { HeaderAccount } from '../components/HeaderAccount';
import type { AccessState, FirebaseAccess, RemoteGameSummary } from '../services/firebaseAccess';
const requests = vi.hoisted(() => ({ submit: vi.fn(), watch: vi.fn() }));
vi.mock('../services/accessRequests', async (original) => ({
  ...(await original<typeof import('../services/accessRequests')>()),
  createAccessRequestsService: () => requests,
}));
const remote = vi.hoisted(() => ({ command: vi.fn(), read: vi.fn(), watch: vi.fn() }));
vi.mock('../services/firebaseAccess', async (original) => ({
  ...(await original<typeof import('../services/firebaseAccess')>()),
  createFirebaseAccess: () => {
    throw new Error('Configuração necessária');
  },
}));
vi.mock('@/features/ai-player', async (original) => ({
  ...(await original<typeof import('@/features/ai-player')>()),
  AiCatalogProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/features/games', async (original) => {
  const actual = await original<typeof import('@/features/games')>();
  return {
    ...actual,
    createRemoteGamesService: () => remote,
    NewRemoteGame: (props: { embedded?: boolean; onBusyChange?: (value: boolean) => void }) => (
      <actual.NewRemoteGame {...props} service={remote} />
    ),
  };
});
let update: (state: AccessState) => void,
  games: (entries: RemoteGameSummary[]) => void,
  gamesError: (message: string) => void;
let service: FirebaseAccess;
const profile = {
  uid: 'member',
  email: 'member@example.com',
  name: 'Gabriel Ribeiro',
  photoURL: 'https://example.com/avatar.jpg',
};
const approved: AccessState = {
  phase: 'approved',
  member: { uid: 'member', email: profile.email },
  profile,
};
beforeEach(() => {
  vi.clearAllMocks();
  remote.command.mockImplementation((value: { id: string }) => Promise.resolve({ id: value.id }));
  service = {
    subscribe: vi.fn<FirebaseAccess['subscribe']>((listener) => {
      update = listener;
      return vi.fn();
    }),
    watchGames: vi.fn<FirebaseAccess['watchGames']>((_member, success, failure) => {
      games = success;
      gamesError = failure;
      return vi.fn();
    }),
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
});
function open(inject = true) {
  return render(
    <MemoryRouter>
      {inject ? (
        <AccessProvider enabled service={service}>
          <header>
            <HeaderAccount />
          </header>
          <main>
            <FirebasePage />
          </main>
        </AccessProvider>
      ) : (
        <FirebasePage />
      )}
    </MemoryRouter>,
  );
}
describe('Jogar com Gemini', () => {
  it('mostra configuração ausente sem impedir modo local', async () => {
    open(false);
    expect(await screen.findByText('Configuração necessária')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jogar localmente' })).toHaveAttribute(
      'href',
      '/local',
    );
  });
  it('oferece login e mantém saída no menu mesmo sem aprovação', async () => {
    open();
    const user = userEvent.setup();
    expect(screen.getByText('Verificando sessão e aprovação')).toBeInTheDocument();
    act(() => update({ phase: 'signed-out' }));
    await user.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Entrar com Google' }),
    );
    expect(service.login).toHaveBeenCalledOnce();
    act(() => update({ phase: 'denied', profile }));
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Conta de Gabriel Ribeiro' }));
    await user.click(screen.getByRole('menuitem', { name: 'Sair' }));
    expect(service.logout).toHaveBeenCalledOnce();
  });
  it('consulta a prévia somente no hover com o proprietário atual e remove ao perder acesso', async () => {
    remote.read.mockResolvedValue({ human: 'b', moves: [{ from: 'e2', to: 'e4' }] });
    open();
    act(() => update(approved));
    act(() => games([{ id: 'one', lastMoveAt: '2026-10-16T00:00:00Z', status: 'active' }]));
    expect(remote.read).not.toHaveBeenCalled();
    fireEvent.mouseEnter(screen.getByRole('link', { name: /Partida com Gemini/ }));
    expect(await screen.findByRole('img', { name: /pretas embaixo/ })).toHaveAccessibleName(
      /e4: peão branco/,
    );
    expect(remote.read).toHaveBeenCalledWith('one', 'member');
    expect(remote.command).not.toHaveBeenCalled();
    act(() => update({ phase: 'denied', profile }));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
  it('lista partidas, estado vazio e limpa dados ao perder aprovação', () => {
    open();
    act(() => update(approved));
    expect(screen.queryByRole('button', { name: 'Testar modelo' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Modelo da IA')).not.toBeInTheDocument();
    expect(screen.getByText('Carregando seus jogos')).toBeInTheDocument();
    act(() => games([]));
    expect(screen.getByText('Sua primeira partida começa aqui')).toBeInTheDocument();
    act(() =>
      games([
        {
          id: 'one',
          lastMoveAt: '2026-10-16T00:00:00Z',
          status: 'active',
          model: 'gemini-4-argon',
          thinking: 'high',
          human: 'b',
          movesCount: 4,
        },
        { id: 'two', lastMoveAt: '2026-10-15T00:00:00Z', status: 'finished' },
      ]),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Gemini 4 Argon/ })).toHaveAttribute(
      'href',
      '/firebase/one',
    );
    expect(screen.getByText(/Você de pretas · 4 lances · Alto/)).toBeInTheDocument();
    act(() => update({ phase: 'denied', profile }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
  it('trata erros de sessão, consulta recuperável e popup sem mascarar aprovação', async () => {
    open();
    const user = userEvent.setup();
    act(() => update({ phase: 'error', message: 'Falha na verificação' }));
    expect(screen.getByText('Falha na verificação')).toBeInTheDocument();
    act(() => update(approved));
    act(() => gamesError('Consulta recusada'));
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(service.watchGames).toHaveBeenCalledTimes(2);
    act(() => update({ phase: 'signed-out' }));
    vi.mocked(service.login).mockRejectedValue({ code: 'auth/popup-closed-by-user' });
    await user.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Entrar com Google' }),
    );
    expect(
      await screen.findByText('Login cancelado. Você pode tentar novamente.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar mensagem' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('mostra foto/nome, e-mail no menu, iniciais quando a foto falha e fecha por Escape/fora', async () => {
    open();
    act(() => update(approved));
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: 'Conta de Gabriel Ribeiro' });
    const image = trigger.querySelector('img')!;
    expect(image).toHaveAttribute('src', profile.photoURL);
    fireEvent.error(image);
    expect(within(trigger).getByText('GR')).toBeInTheDocument();
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Sair' })).toHaveFocus());
    expect(within(screen.getByRole('menu')).getByText(profile.email)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await user.click(screen.getByRole('heading', { name: 'Meus jogos' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
  it('cria somente no modal e impede fechá-lo durante a confirmação', async () => {
    open();
    act(() => update(approved));
    act(() => games([]));
    const user = userEvent.setup();
    const trigger = screen.getByRole('button', { name: 'Nova partida' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Nova partida' });
    expect(within(dialog).getByLabelText('Sua cor')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Fechar diálogo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    let finish!: (value: { id: string }) => void;
    remote.command.mockImplementation(
      (value: { id: string }) =>
        new Promise((resolve) => {
          finish = () => resolve({ id: value.id });
        }),
    );
    await user.click(screen.getByRole('button', { name: 'Começar partida contra IA' }));
    expect(screen.getByRole('button', { name: 'Fechar diálogo' })).toBeDisabled();
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));
    expect(dialog).toBeInTheDocument();
    await act(async () => {
      finish({ id: 'ignored' });
      await Promise.resolve();
    });
    expect(remote.command).toHaveBeenCalledOnce();
  });
});

it('oferece solicitação a conta verificada e abre biblioteca ao aprovar sem novo login', async () => {
  requests.watch.mockImplementation((_uid: string, _email: string, next: (entry: null) => void) => {
    next(null);
    return vi.fn();
  });
  requests.submit.mockResolvedValue({
    uid: profile.uid,
    email: profile.email,
    status: 'pending',
    createdAt: '2026-10-16T00:00:00.000Z',
  });
  open();
  act(() => update({ phase: 'denied', profile, canRequest: true }));
  await userEvent.setup().click(screen.getByRole('button', { name: 'Solicitar acesso' }));
  expect(await screen.findByText('Solicitação pendente')).toBeInTheDocument();
  act(() => update(approved));
  expect(screen.getByRole('heading', { name: 'Meus jogos' })).toBeInTheDocument();
  expect(service.login).not.toHaveBeenCalled();
  expect(screen.queryByText('Solicitação pendente')).not.toBeInTheDocument();
});
