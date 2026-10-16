import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebasePage } from '../components/FirebasePage';
import type { AccessState, FirebaseAccess, RemoteGameSummary } from '../services/firebaseAccess';
vi.mock('../services/firebaseAccess', async (original) => ({
  ...(await original<typeof import('../services/firebaseAccess')>()),
  createFirebaseAccess: () => {
    throw new Error('Configuração necessária');
  },
}));
let update: (state: AccessState) => void;
let games: (entries: RemoteGameSummary[]) => void;
let gamesError: (message: string) => void;
let service: FirebaseAccess;
beforeEach(() => {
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
      <FirebasePage service={inject ? service : undefined} />
    </MemoryRouter>,
  );
}
const approved: AccessState = {
  phase: 'approved',
  member: { uid: 'member', email: 'member@example.com' },
};

describe('entrada Firebase', () => {
  it('mostra configuração ausente sem impedir modo local', () => {
    open(false);
    expect(screen.getByText('Configuração necessária')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jogar localmente' })).toHaveAttribute(
      'href',
      '/local',
    );
  });
  it('oferece Google apenas sem sessão e permite sair quando negado', async () => {
    const user = userEvent.setup();
    open();
    expect(screen.getByText('Verificando sessão e aprovação')).toBeInTheDocument();
    act(() => update({ phase: 'signed-out' }));
    await user.click(screen.getByRole('button', { name: 'Entrar com Google' }));
    expect(service.login).toHaveBeenCalled();
    act(() => update({ phase: 'denied' }));
    expect(screen.getByText('Acesso não autorizado')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(service.logout).toHaveBeenCalled();
  });
  it('lista jogos próprios, vazio e limpa os dados ao perder aprovação', () => {
    open();
    act(() => update(approved));
    expect(screen.getByRole('button', { name: 'Testar modelo' })).toBeInTheDocument();
    expect(screen.getByText('Carregando seus jogos')).toBeInTheDocument();
    act(() => games([]));
    expect(screen.getByText('Nenhum jogo conectado')).toBeInTheDocument();
    act(() =>
      games([
        { id: 'one', lastMoveAt: '2026-10-16T00:00:00Z', status: 'active' },
        { id: 'two', lastMoveAt: '2026-10-15T00:00:00Z', status: 'finished' },
      ]),
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    act(() => update({ phase: 'denied' }));
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Testar modelo' })).not.toBeInTheDocument();
  });
  it('trata erros de sessão, consulta e popup sem mascarar aprovação', async () => {
    const user = userEvent.setup();
    open();
    act(() => update({ phase: 'error', message: 'Falha na verificação' }));
    expect(screen.getByText('Falha na verificação')).toBeInTheDocument();
    act(() => update(approved));
    act(() => gamesError('Consulta recusada'));
    expect(screen.getByText('Consulta recusada')).toBeInTheDocument();
    act(() => update({ phase: 'signed-out' }));
    vi.mocked(service.login).mockRejectedValue({ code: 'auth/popup-closed-by-user' });
    await user.click(screen.getByRole('button', { name: 'Entrar com Google' }));
    await waitFor(() =>
      expect(screen.getByText('Login cancelado. Você pode tentar novamente.')).toBeInTheDocument(),
    );
  });
});
