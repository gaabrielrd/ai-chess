import { describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { renderWithProviders, screen, within } from '@/test/render';
import { HomePage } from '../components/HomePage';

describe('entrada do AI Chess', () => {
  it('apresenta os dois modos e orienta o acesso ao Gemini', () => {
    renderWithProviders(<HomePage />);
    expect(screen.getByRole('heading', { name: 'AI Chess', level: 1 })).toBeInTheDocument();
    const choices = screen.getByRole('navigation', { name: 'Escolha como jogar' });
    expect(within(choices).getByRole('link', { name: 'Jogar localmente' })).toHaveAttribute(
      'href',
      '/local',
    );
    expect(within(choices).getByRole('link', { name: 'Jogar com Gemini' })).toHaveAttribute(
      'href',
      '/firebase',
    );
    expect(screen.getByText(/Sem login · partidas salvas neste navegador/)).toBeInTheDocument();
    expect(screen.getByText(/Login com Google · partidas salvas na sua conta/)).toBeInTheDocument();
    expect(screen.getByText(/Entre com Google e solicite acesso/)).toBeInTheDocument();
    expect(screen.queryByText(/em validação|jogos Firebase|sem relógio/i)).not.toBeInTheDocument();
  });
  it.each([
    ['Jogar localmente', '/local', 'Biblioteca local'],
    ['Jogar com Gemini', '/firebase', 'Acesso ao Gemini'],
  ])('abre o destino de %s pelo teclado', async (name, path, title) => {
    const { user } = renderWithProviders(
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path={path} element={<h1>{title}</h1>} />
      </Routes>,
    );
    screen.getByRole('link', { name }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });
});
