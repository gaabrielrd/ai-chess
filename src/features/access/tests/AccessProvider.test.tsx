import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { AccessProvider } from '../components/AccessProvider';
import { HeaderAccount } from '../components/HeaderAccount';
import type { FirebaseAccess } from '../services/firebaseAccess';
function service(): FirebaseAccess {
  return {
    subscribe: vi.fn<FirebaseAccess['subscribe']>((listener) => {
      listener({ phase: 'signed-out' });
      return vi.fn();
    }),
    watchGames: vi.fn(),
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
  };
}
it('não carrega Firebase no modo local e ativa apenas por ação explícita de login', async () => {
  const connection = service(),
    load = vi.fn().mockResolvedValue(connection);
  render(
    <AccessProvider load={load}>
      <HeaderAccount />
    </AccessProvider>,
  );
  expect(load).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Entrar com Google' }));
  await waitFor(() => expect(connection.login).toHaveBeenCalledOnce());
  expect(load).toHaveBeenCalledOnce();
  expect(connection.subscribe).toHaveBeenCalledOnce();
});
it('reutiliza uma sessão entre header e conteúdo e cancela a assinatura ao sair', async () => {
  const connection = service(),
    load = vi.fn().mockResolvedValue(connection);
  const stop = vi.fn();
  vi.mocked(connection.subscribe).mockImplementation((listener) => {
    listener({ phase: 'signed-out' });
    return stop;
  });
  const view = render(
    <AccessProvider enabled load={load}>
      <HeaderAccount />
      <div>Conteúdo</div>
    </AccessProvider>,
  );
  await waitFor(() => expect(connection.subscribe).toHaveBeenCalledOnce());
  view.rerender(
    <AccessProvider enabled load={load}>
      <HeaderAccount />
      <div>Outra tela</div>
    </AccessProvider>,
  );
  expect(load).toHaveBeenCalledOnce();
  view.unmount();
  expect(stop).toHaveBeenCalledOnce();
});
it('descarta conexão que termina depois de desmontar', async () => {
  const connection = service();
  let finish!: (value: FirebaseAccess) => void;
  const load = () =>
    new Promise<FirebaseAccess>((resolve) => {
      finish = resolve;
    });
  const view = render(
    <AccessProvider enabled load={load}>
      <HeaderAccount />
    </AccessProvider>,
  );
  view.unmount();
  await act(async () => {
    finish(connection);
    await Promise.resolve();
  });
  expect(connection.subscribe).not.toHaveBeenCalled();
});
