import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { expect, it, vi } from 'vitest';
import { NewRemoteGame } from '../components/NewRemoteGame';
import type { RemoteGamesService } from '../services/remoteGames';

function Destination() {
  return <p>Aberta: {useParams().id}</p>;
}
it('cria a cor escolhida e só navega após confirmação; retry reutiliza o mesmo identificador', async () => {
  const command = vi
    .fn<RemoteGamesService['command']>()
    .mockRejectedValueOnce(new Error('Rede'))
    .mockImplementation((value) => Promise.resolve({ id: value.id }));
  const service = { command, watch: vi.fn(), read: vi.fn() };
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<NewRemoteGame service={service} />} />
        <Route path="/firebase/:id" element={<Destination />} />
      </Routes>
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Sua cor'), 'b');
  await user.click(screen.getByRole('button', { name: 'Começar partida contra IA' }));
  expect(await screen.findByText(/Não foi possível confirmar/)).toBeInTheDocument();
  expect(screen.queryByText(/Aberta:/)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Começar partida contra IA' }));
  expect(await screen.findByText(/Aberta:/)).toBeInTheDocument();
  expect(command.mock.calls[0]?.[0]).toEqual(command.mock.calls[1]?.[0]);
  expect(command.mock.calls[0]?.[0].color).toBe('b');
});
