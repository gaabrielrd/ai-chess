import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { AiConnectionTest } from '../components/AiConnectionTest';

it('só chama após clique, mostra carregamento e apresenta a jogada validada', async () => {
  let finish!: (value: {
    model: string;
    thinking: 'default';
    san: string;
    explanation: string;
  }) => void;
  const run = vi.fn(
    () =>
      new Promise<{ model: string; thinking: 'default'; san: string; explanation: string }>(
        (resolve) => {
          finish = resolve;
        },
      ),
  );
  render(<AiConnectionTest run={run} />);
  expect(run).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Testar modelo' }));
  expect(screen.getByRole('button', { name: 'Testar modelo' })).toBeDisabled();
  expect(screen.getByText('Consultando Gemini e validando a jogada')).toBeInTheDocument();
  finish({
    model: 'gemini-3.5-flash-lite',
    thinking: 'default',
    san: 'e4',
    explanation: 'Controla o centro.',
  });
  expect(await screen.findByText('Conexão validada')).toBeInTheDocument();
  expect(screen.getByText('Controla o centro.')).toBeInTheDocument();
  expect(run).toHaveBeenCalledTimes(1);
});

it('preserva o erro explícito e permite tentar novamente sem retry automático', async () => {
  const run = vi.fn().mockRejectedValue({ code: 'functions/not-found' });
  render(<AiConnectionTest run={run} />);
  await userEvent.click(screen.getByRole('button', { name: 'Testar modelo' }));
  expect(await screen.findByText(/Publique o backend/)).toBeInTheDocument();
  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Testar modelo' })).toBeEnabled();
  expect(screen.queryByText('Conexão validada')).not.toBeInTheDocument();
});
