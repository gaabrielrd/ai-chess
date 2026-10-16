import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { AiCatalogProvider, AiConfigurationFields } from '../components/AiCatalog';
import { DEFAULT_AI, INITIAL_CAPABILITIES } from '../model/aiConfiguration';
import { NewRemoteGame } from '@/features/games';
const validated = INITIAL_CAPABILITIES.map((item) => ({
  ...item,
  available: true,
  validatedAt: '2026-10-16T00:00:00Z',
}));

it('carrega todos os pares validados no backend e envia a escolha ao criar partida', async () => {
  const command = vi
    .fn()
    .mockImplementation((value: { id: string }) => Promise.resolve({ id: value.id }));
  render(
    <MemoryRouter>
      <AiCatalogProvider load={() => Promise.resolve(validated)}>
        <NewRemoteGame service={{ command, watch: vi.fn(), read: vi.fn() }} />
      </AiCatalogProvider>
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
  expect(within(screen.getByLabelText('Modelo da IA')).getAllByRole('option')).toHaveLength(3);
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Modelo da IA'), 'gemini-3.8-flash');
  expect(
    within(screen.getByLabelText('Raciocínio da IA')).queryByRole('option', { name: 'Mínimo' }),
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Raciocínio da IA'), 'high');
  await user.click(screen.getByRole('button', { name: 'Começar partida contra IA' }));
  expect(command).toHaveBeenCalledWith(
    expect.objectContaining({ action: 'create', model: 'gemini-3.8-flash', thinking: 'high' }),
  );
});
it('mostra falha do catálogo, bloqueia seleção e permite recuperar sem chamar IA', async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce({ code: 'functions/not-found' })
    .mockResolvedValue(validated);
  render(
    <AiCatalogProvider load={load}>
      <AiConfigurationFields value={DEFAULT_AI} onChange={vi.fn()} />
    </AiCatalogProvider>,
  );
  expect(await screen.findByText('Catálogo indisponível')).toBeInTheDocument();
  expect(screen.getByLabelText('Modelo da IA')).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Recarregar modelos' }));
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
  expect(load).toHaveBeenCalledTimes(2);
});
it('oculta pares ainda não confirmados e muda nível explicitamente ao escolher outro modelo', async () => {
  const change = vi.fn();
  const view = render(<AiConfigurationFields value={DEFAULT_AI} onChange={change} />);
  expect(within(screen.getByLabelText('Modelo da IA')).getAllByRole('option')).toHaveLength(1);
  view.rerender(
    <AiCatalogProvider load={() => Promise.resolve(validated)}>
      <AiConfigurationFields value={{ ...DEFAULT_AI, thinking: 'minimal' }} onChange={change} />
    </AiCatalogProvider>,
  );
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
  await userEvent.selectOptions(screen.getByLabelText('Modelo da IA'), 'gemini-4-argon');
  expect(change).toHaveBeenCalledWith({ model: 'gemini-4-argon', thinking: 'default' });
});
