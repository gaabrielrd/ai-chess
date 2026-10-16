import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AccessRequestPanel } from '../components/AccessRequestPanel';
import type { AccessRequest, AccessRequestsService } from '../services/accessRequests';
const entry: AccessRequest = {
  uid: 'alice',
  email: 'alice@example.com',
  status: 'pending',
  createdAt: '2026-10-16T00:00:00.000Z',
};
function setup() {
  let update!: (entry: AccessRequest | null) => void, failure!: (error: unknown) => void;
  const stop = vi.fn();
  const service: AccessRequestsService = {
    submit: vi.fn().mockResolvedValue(entry),
    watch: vi.fn<AccessRequestsService['watch']>((_uid, _email, next, error) => {
      update = next;
      failure = error;
      return stop;
    }),
  };
  const view = render(<AccessRequestPanel uid="alice" email={entry.email} service={service} />);
  return {
    ...view,
    service,
    stop,
    update: (value: AccessRequest | null) => act(() => update(value)),
    failure: (error: unknown) => act(() => failure(error)),
  };
}
describe('solicitação explícita', () => {
  it('consulta sem enviar; confirma envio, acompanha decisão e descarta a assinatura', async () => {
    const view = setup(),
      user = userEvent.setup();
    expect(screen.getByText('Consultando solicitação')).toBeInTheDocument();
    expect(view.service.submit).not.toHaveBeenCalled();
    view.update(null);
    await user.click(screen.getByRole('button', { name: 'Solicitar acesso' }));
    expect(await screen.findByText('Solicitação pendente')).toBeInTheDocument();
    expect(view.service.submit).toHaveBeenCalledOnce();
    view.update({ ...entry, status: 'rejected' });
    expect(screen.getByText('Solicitação rejeitada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Solicitar acesso' })).not.toBeInTheDocument();
    view.update({ ...entry, status: 'approved' });
    expect(screen.getByText('Solicitação aprovada')).toBeInTheDocument();
    view.unmount();
    expect(view.stop).toHaveBeenCalled();
  });
  it('não confirma falha e permite recuperar consulta e envio', async () => {
    const view = setup(),
      user = userEvent.setup();
    view.failure(new Error());
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(view.service.watch).toHaveBeenCalledTimes(2);
    view.update(null);
    vi.mocked(view.service.submit).mockRejectedValueOnce(new Error());
    await user.click(screen.getByRole('button', { name: 'Solicitar acesso' }));
    expect(await screen.findByText(/Não foi possível confirmar/)).toBeInTheDocument();
    expect(screen.queryByText('Solicitação pendente')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Solicitar acesso' }));
    expect(await screen.findByText('Solicitação pendente')).toBeInTheDocument();
  });
  it('bloqueia envio duplicado e ignora resposta depois de sair da tela', async () => {
    const view = setup(),
      user = userEvent.setup();
    let finish!: (entry: AccessRequest) => void;
    vi.mocked(view.service.submit).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    view.update(null);
    await user.dblClick(screen.getByRole('button', { name: 'Solicitar acesso' }));
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    expect(view.service.submit).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => {
      finish(entry);
      await Promise.resolve();
    });
  });
});

it('não regride uma decisão recebida ao vivo quando o envio termina depois', async () => {
  const view = setup();
  let finish!: (entry: AccessRequest) => void;
  vi.mocked(view.service.submit).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  view.update(null);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Solicitar acesso' }));
  view.update({ ...entry, status: 'rejected' });
  await act(async () => {
    finish(entry);
    await Promise.resolve();
  });
  expect(screen.getByText('Solicitação rejeitada')).toBeInTheDocument();
  expect(screen.queryByText('Solicitação pendente')).not.toBeInTheDocument();
});

it('recusa resposta de envio com identidade incompatível', async () => {
  const view = setup();
  vi.mocked(view.service.submit).mockResolvedValue({ ...entry, uid: 'other' });
  view.update(null);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Solicitar acesso' }));
  expect(await screen.findByText(/Não foi possível confirmar/)).toBeInTheDocument();
  expect(screen.queryByText('Solicitação pendente')).not.toBeInTheDocument();
});
