import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AccessProvider, AdminNavigation } from '@/features/access';
import type { AccessState, FirebaseAccess } from '@/features/access';
import { AdminPage } from '../components/AdminPage';
import type { AdminRequestsService } from '../services/adminRequests';
const entry = {
  uid: 'alice',
  email: 'alice@example.com',
  status: 'pending' as const,
  createdAt: '2026-10-16T00:00:00.000Z',
};
const admin: AccessState = {
  phase: 'denied',
  isAdmin: true,
  profile: { uid: 'admin', email: 'admin@example.com', name: 'Admin', photoURL: null },
};
function setup() {
  let update!: (state: AccessState) => void;
  const access: FirebaseAccess = {
    subscribe: (next) => {
      update = next;
      return vi.fn();
    },
    login: vi.fn(),
    logout: vi.fn(),
    watchGames: vi.fn(),
  };
  const service: AdminRequestsService = {
    list: vi.fn().mockResolvedValue({ items: [entry], nextCursor: null }),
    decide: vi.fn<AdminRequestsService['decide']>((email, decision) =>
      Promise.resolve({
        ...entry,
        email,
        status: decision,
        reviewedAt: entry.createdAt,
        reviewedByUid: 'admin',
      }),
    ),
  };
  render(
    <MemoryRouter>
      <AccessProvider enabled service={access}>
        <AdminNavigation />
        <AdminPage service={service} />
      </AccessProvider>
    </MemoryRouter>,
  );
  return { service, update: (state: AccessState) => act(() => update(state)) };
}
describe('painel administrativo', () => {
  it('bloqueia acesso direto e navegação sem role, incluindo sessão com falha', () => {
    const view = setup();
    expect(screen.getByText('Verificando acesso administrativo')).toBeInTheDocument();
    view.update({ phase: 'signed-out' });
    expect(screen.getByRole('link', { name: 'Entrar com Google' })).toHaveAttribute(
      'href',
      '/firebase',
    );
    view.update({ phase: 'error', message: 'Sem conexão' });
    expect(screen.getByText('Sem conexão')).toBeInTheDocument();
    view.update({ phase: 'approved', member: { uid: 'user', email: 'user@example.com' } });
    expect(screen.getByText('Acesso administrativo negado')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administração' })).not.toBeInTheDocument();
    expect(view.service.list).not.toHaveBeenCalled();
  });
  it('lista pendentes, confirma aprovação e restaura foco ao cancelar', async () => {
    const view = setup(),
      user = userEvent.setup();
    view.update(admin);
    const trigger = await screen.findByRole('button', { name: `Aprovar ${entry.email}` });
    expect(screen.getByRole('link', { name: 'Administração' })).toHaveAttribute('href', '/admin');
    expect(view.service.list).toHaveBeenCalledWith('pending', null);
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(trigger).toHaveFocus();
    expect(view.service.decide).not.toHaveBeenCalled();
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Confirmar decisão' }));
    expect(await screen.findByRole('status')).toHaveTextContent('aprovado');
    expect(view.service.decide).toHaveBeenCalledWith(entry.email, 'approved');
    expect(
      screen.queryByRole('button', { name: `Aprovar ${entry.email}` }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Nenhuma solicitação nesta página')).toBeInTheDocument();
  });
  it('pagina, volta e filtra sem manter o cursor da situação anterior', async () => {
    const view = setup(),
      user = userEvent.setup();
    const cursor = { email: entry.email, createdAt: entry.createdAt };
    vi.mocked(view.service.list)
      .mockResolvedValueOnce({ items: [entry], nextCursor: cursor })
      .mockResolvedValueOnce({ items: [], nextCursor: null });
    view.update(admin);
    await user.click(await screen.findByRole('button', { name: 'Próxima página' }));
    expect(view.service.list).toHaveBeenLastCalledWith('pending', cursor);
    await user.click(await screen.findByRole('button', { name: 'Página anterior' }));
    expect(view.service.list).toHaveBeenLastCalledWith('pending', null);
    vi.mocked(view.service.list).mockResolvedValueOnce({
      items: [{ ...entry, status: 'rejected', reviewedAt: entry.createdAt }],
      nextCursor: null,
    });
    await user.selectOptions(screen.getByLabelText('Situação'), 'rejected');
    expect(view.service.list).toHaveBeenLastCalledWith('rejected', null);
    expect(await screen.findByText(/Decidido em/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: `Rejeitar ${entry.email}` }),
    ).not.toBeInTheDocument();
  });
  it('trata erro, conflito e recuperação, sem confirmar sucesso indevido', async () => {
    const view = setup(),
      user = userEvent.setup();
    vi.mocked(view.service.list).mockRejectedValueOnce(new Error());
    view.update(admin);
    expect(await screen.findByText(/Não foi possível confirmar/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Atualizar lista' }));
    await user.click(await screen.findByRole('button', { name: `Rejeitar ${entry.email}` }));
    vi.mocked(view.service.decide).mockRejectedValueOnce({ code: 'functions/aborted' });
    await user.click(screen.getByRole('button', { name: 'Confirmar decisão' }));
    expect(await screen.findByText(/O pedido mudou/)).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar decisão' }));
    expect(await screen.findByRole('status')).toHaveTextContent('rejeitado');
  });
  it('bloqueia duplicação enquanto salva e limpa tela/diálogo ao perder a role', async () => {
    const view = setup(),
      user = userEvent.setup();
    view.update(admin);
    let finish!: (entry: Awaited<ReturnType<AdminRequestsService['decide']>>) => void;
    vi.mocked(view.service.decide).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    await user.click(await screen.findByRole('button', { name: `Aprovar ${entry.email}` }));
    await user.dblClick(screen.getByRole('button', { name: 'Confirmar decisão' }));
    expect(screen.getByRole('button', { name: 'Salvando…' })).toBeDisabled();
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar diálogo' }),
    ).toBeDisabled();
    expect(view.service.decide).toHaveBeenCalledOnce();
    view.update({ ...admin, isAdmin: false });
    expect(screen.getByText('Acesso administrativo negado')).toBeInTheDocument();
    expect(screen.queryByText(entry.email)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(async () => {
      finish({ ...entry, status: 'approved' });
      await Promise.resolve();
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
  it('nega dados após recusa do backend e descarta lista atrasada de outra sessão', async () => {
    const view = setup(),
      user = userEvent.setup();
    vi.mocked(view.service.list).mockRejectedValueOnce({ code: 'functions/permission-denied' });
    view.update(admin);
    expect(await screen.findByText('Acesso administrativo negado')).toBeInTheDocument();
    view.update({ ...admin, isAdmin: false });
    let finish!: (value: Awaited<ReturnType<AdminRequestsService['list']>>) => void;
    vi.mocked(view.service.list).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    view.update(admin);
    view.update({ phase: 'signed-out' });
    await act(async () => {
      finish({ items: [entry], nextCursor: null });
      await Promise.resolve();
    });
    expect(screen.queryByText(entry.email)).not.toBeInTheDocument();
    vi.mocked(view.service.list).mockResolvedValue({ items: [entry], nextCursor: null });
    view.update(admin);
    await user.click(await screen.findByRole('button', { name: `Aprovar ${entry.email}` }));
    vi.mocked(view.service.decide).mockRejectedValueOnce({ code: 'functions/permission-denied' });
    await user.click(screen.getByRole('button', { name: 'Confirmar decisão' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
