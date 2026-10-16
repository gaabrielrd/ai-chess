import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { GamePreviewLink } from '../components/GamePreviewLink';

const game = { human: 'b' as const, moves: [{ from: 'e2' as const, to: 'e4' as const }] };
function open(loadPosition = vi.fn().mockResolvedValue(game)) {
  render(
    <MemoryRouter>
      <GamePreviewLink to="/local/test" loadPosition={loadPosition}>
        Minha partida
      </GamePreviewLink>
    </MemoryRouter>,
  );
  return { link: screen.getByRole('link'), loadPosition };
}
it('consulta somente ao abrir e mostra posição salva orientada para o jogador, sem controles de jogo', async () => {
  const { link, loadPosition } = open();
  expect(loadPosition).not.toHaveBeenCalled();
  fireEvent.mouseEnter(link);
  expect(screen.getByRole('status')).toHaveTextContent('Carregando tabuleiro');
  const board = await screen.findByRole('img', { name: /pretas embaixo/ });
  expect(board).toHaveAccessibleName(/e4: peão branco/);
  expect(board).not.toHaveAccessibleName(/e2: peão branco/);
  expect(board.firstElementChild).toHaveAttribute('data-square', 'h1');
  expect(within(screen.getByRole('tooltip')).queryByRole('button')).not.toBeInTheDocument();
  expect(link).toHaveAttribute('href', '/local/test');
  expect(link).toHaveAttribute('aria-describedby', screen.getByRole('tooltip').id);
  fireEvent.mouseEnter(link);
  expect(loadPosition).toHaveBeenCalledTimes(1);
  fireEvent.mouseLeave(link, { relatedTarget: screen.getByRole('tooltip') });
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.mouseLeave(screen.getByRole('tooltip'), { relatedTarget: link });
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.mouseLeave(link);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});
it('abre por foco, fecha com Escape sem reabrir e fecha em blur/rolagem/resize', async () => {
  const { link } = open();
  fireEvent.focus(link);
  await screen.findByRole('img');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.focus(link);
  await screen.findByRole('img');
  fireEvent.scroll(screen.getByRole('tooltip'));
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.scroll(window);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.focus(link);
  await screen.findByRole('img');
  fireEvent.resize(window);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  fireEvent.focus(link);
  await screen.findByRole('img');
  fireEvent.blur(link);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});
it.each(['reject', 'missing', 'invalid'])(
  'preserva a lista quando a prévia falha: %s',
  async (failure) => {
    const load =
      failure === 'reject'
        ? vi.fn().mockRejectedValue(new Error('permission-denied'))
        : vi
            .fn()
            .mockResolvedValue(
              failure === 'missing' ? null : { ...game, moves: [{ from: 'e2', to: 'e5' }] },
            );
    const { link } = open(load);
    fireEvent.mouseEnter(link);
    expect(await screen.findByText(/Prévia indisponível/)).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/local/test');
  },
);
it('ignora resposta atrasada depois de fechar e reabrir para uma posição nova', async () => {
  let resolve!: (value: typeof game) => void;
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValueOnce({ human: 'w', moves: [] });
  const { link } = open(load);
  fireEvent.mouseEnter(link);
  fireEvent.mouseLeave(link);
  fireEvent.focus(link);
  expect(await screen.findByRole('img')).toHaveAccessibleName(/brancas embaixo/);
  await act(async () => {
    resolve(game);
    await Promise.resolve();
  });
  expect(screen.getByRole('img')).toHaveAccessibleName(/brancas embaixo/);
  expect(screen.getByRole('img').firstElementChild).toHaveAttribute('data-square', 'a8');
  fireEvent.mouseLeave(screen.getByRole('tooltip'));
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});
