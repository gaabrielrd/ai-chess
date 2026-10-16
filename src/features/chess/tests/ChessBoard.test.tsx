import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { Premove } from '../model/premove';
import { ChessBoard } from '../components/ChessBoard';

describe('tabuleiro acessível', () => {
  it('enfileira destinos futuros, projeta a mesma peça e limpa a seleção por Esc', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    function Board() {
      const [items, setItems] = useState<Premove[]>([]);
      return (
        <ChessBoard
          position={{ moves: [{ from: 'e2', to: 'e4' }] }}
          human="w"
          disabled={false}
          onMove={onMove}
          premoves={{
            items,
            enqueue: (move) => setItems([...items, move]),
            clear: () => setItems([]),
          }}
        />
      );
    }
    render(<Board />);
    await user.click(screen.getByRole('button', { name: 'e4 peão branco' }));
    await user.click(screen.getByRole('button', { name: 'd5 vazia destino de pré-movimento' }));
    await user.click(screen.getByRole('button', { name: 'd5 peão branco pré-movimentos 1' }));
    await user.keyboard('{ArrowUp}{Enter}');
    expect(
      screen.getByRole('button', { name: 'd6 peão branco pré-movimentos 2' }),
    ).toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'd6 peão branco pré-movimentos 2' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'd6 peão branco pré-movimentos 2' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('escolhe promoção antecipada e não joga imediatamente', async () => {
    const user = userEvent.setup();
    const enqueue = vi.fn(),
      onMove = vi.fn();
    render(
      <ChessBoard
        position={{ initialFen: '4k3/P7/8/8/8/8/8/4K3 b - - 0 1', moves: [] }}
        human="w"
        disabled={false}
        onMove={onMove}
        premoves={{ items: [], enqueue, clear: vi.fn() }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'a7 peão branco' }));
    await user.click(screen.getByRole('button', { name: 'a8 vazia destino de pré-movimento' }));
    await user.click(screen.getByRole('button', { name: 'cavalo' }));
    expect(enqueue).toHaveBeenCalledWith({ from: 'a7', to: 'a8', promotion: 'n', pieceId: 'a7' });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('seleciona, cancela e joga por teclado e destaca destinos legais', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(<ChessBoard position={{ moves: [] }} human="w" disabled={false} onMove={onMove} />);
    const e2 = screen.getByRole('button', { name: 'e2 peão branco' });
    await user.click(e2);
    expect(e2).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    expect(e2).toHaveAttribute('aria-pressed', 'false');
    await user.keyboard('{Enter}{ArrowUp}{ArrowUp}{Enter}');
    expect(onMove).toHaveBeenCalledWith({ from: 'e2', to: 'e4' });
    expect(screen.getByRole('button', { name: 'e4 vazia' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('button', { name: 'a8 torre preto' }), {
      key: 'ArrowUp',
    });
  });
  it('não move peça do oponente ou com tabuleiro bloqueado', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    const { rerender } = render(
      <ChessBoard position={{ moves: [] }} human="w" disabled={false} onMove={onMove} />,
    );
    await user.click(screen.getByRole('button', { name: 'e7 peão preto' }));
    expect(onMove).not.toHaveBeenCalled();
    rerender(<ChessBoard position={{ moves: [] }} human="b" disabled={true} onMove={onMove} />);
    expect(screen.getAllByRole('button')[0]).toHaveAccessibleName('h1 torre branco');
    await user.click(screen.getByRole('button', { name: 'e7 peão preto' }));
    expect(onMove).not.toHaveBeenCalled();
  });
  it('exige escolha explícita de promoção e permite cancelar', async () => {
    const user = userEvent.setup();
    const onMove = vi.fn();
    render(
      <ChessBoard
        position={{ moves: [], initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' }}
        human="w"
        disabled={false}
        onMove={onMove}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'a7 peão branco' }));
    await user.click(screen.getByRole('button', { name: 'a8 vazia destino legal' }));
    expect(onMove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'e1 rei branco' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar promoção' }));
    await user.click(screen.getByRole('button', { name: 'a8 vazia destino legal' }));
    await user.click(screen.getByRole('button', { name: 'cavalo' }));
    expect(onMove).toHaveBeenCalledWith({ from: 'a7', to: 'a8', promotion: 'n' });
  });
});
