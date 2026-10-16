import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { AiCatalogProvider, AiConfigurationFields } from '../components/AiCatalog';
import { AiConnectionTest } from '../components/AiConnectionTest';
import { DEFAULT_AI, INITIAL_CAPABILITIES } from '../model/aiConfiguration';
import { NewRemoteGame } from '@/features/games';

it('libera apenas a combinação testada e a envia na criação da partida', async () => {
  const pair = { model: 'gemini-3.8-flash', thinking: 'high' as const };
  const after = INITIAL_CAPABILITIES.map((item) =>
    item.model === pair.model && item.thinking === pair.thinking
      ? { ...item, available: true, validatedAt: '2026-10-16T20:00:00Z' }
      : item,
  );
  const load = vi.fn().mockResolvedValueOnce(INITIAL_CAPABILITIES).mockResolvedValue(after);
  const run = vi.fn().mockResolvedValue({ ...pair, san: 'e4', explanation: 'Centro.' });
  const command = vi
    .fn()
    .mockImplementation((value: { id: string }) => Promise.resolve({ id: value.id }));
  render(
    <MemoryRouter>
      <AiCatalogProvider load={load}>
        <NewRemoteGame service={{ command, watch: vi.fn(), read: vi.fn() }} />
        <AiConnectionTest run={run} />
      </AiCatalogProvider>
    </MemoryRouter>,
  );
  await waitFor(() => expect(screen.getByLabelText('Modelo da IA')).toBeEnabled());
  expect(
    within(screen.getByLabelText('Modelo da IA')).queryByRole('option', {
      name: 'Gemini 3.8 Flash',
    }),
  ).not.toBeInTheDocument();
  expect(run).not.toHaveBeenCalled();
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Modelo para testar'), pair.model);
  expect(
    within(screen.getByLabelText('Raciocínio para testar')).queryByRole('option', {
      name: 'Mínimo',
    }),
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Raciocínio para testar'), 'high');
  await user.click(screen.getByRole('button', { name: 'Testar modelo' }));
  expect(await screen.findByText('Conexão validada')).toBeInTheDocument();
  expect(run).toHaveBeenCalledWith(pair);
  await user.selectOptions(screen.getByLabelText('Modelo da IA'), pair.model);
  expect(screen.getByLabelText('Raciocínio da IA')).toHaveValue('high');
  expect(within(screen.getByLabelText('Raciocínio da IA')).getAllByRole('option')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Começar partida contra IA' }));
  expect(command).toHaveBeenCalledWith(expect.objectContaining({ action: 'create', ...pair }));
});

it('mostra falha do catálogo, bloqueia seleção e permite recuperar sem chamar IA', async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce({ code: 'functions/not-found' })
    .mockResolvedValue(INITIAL_CAPABILITIES);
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

it('troca nível incompatível por opção explícita suportada ao escolher outro candidato', async () => {
  const change = vi.fn();
  render(
    <AiConfigurationFields
      candidates
      value={{ ...DEFAULT_AI, thinking: 'minimal' }}
      onChange={change}
    />,
  );
  await userEvent.selectOptions(screen.getByLabelText('Modelo para testar'), 'gemini-4-argon');
  expect(change).toHaveBeenCalledWith({ model: 'gemini-4-argon', thinking: 'default' });
});
