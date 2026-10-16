import { useState } from 'react';
import type { Premove } from '../model/premove';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChessBoard } from '../components/ChessBoard';
import { PieceAppearanceProvider, type PieceSet } from '../model/pieceAppearance';
import type { Position } from '../model/position';

function pointer(target: Element, type: string, x: number, y: number, extra = {}) {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, ...extra });
  Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true } });
  fireEvent(target, event);
}
function board() {
  return screen.getByRole('group', { name: 'Tabuleiro de xadrez' });
}
function square(at: string) {
  return document.getElementById(`square-${at}`)!;
}
function start(from = 'e2') {
  pointer(square(from), 'pointerdown', 450, 650);
  pointer(board(), 'pointermove', 450, 600);
}
function setup(position: Position = { moves: [] }, human: 'w' | 'b' = 'w', disabled = false) {
  const onMove = vi.fn();
  const props = { position, human, disabled, onMove };
  const result = render(<ChessBoard {...props} />);
  vi.spyOn(board(), 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 800,
    height: 800,
    right: 800,
    bottom: 800,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
  return { ...result, onMove, props };
}

describe('arraste de peças', () => {
  it('toque permite rolagem sem iniciar arraste e mantém seleção por toque', () => {
    const { onMove } = setup();
    for (const [type, y] of [
      ['pointerdown', 650],
      ['pointermove', 450],
      ['pointerup', 450],
    ] as const) {
      const event = new MouseEvent(type, { bubbles: true, clientX: 450, clientY: y });
      Object.defineProperties(event, {
        pointerId: { value: 2 },
        isPrimary: { value: true },
        pointerType: { value: 'touch' },
      });
      fireEvent(type === 'pointerdown' ? square('e2') : board(), event);
    }
    expect(board()).toHaveAttribute('data-dragging', 'false');
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(square('e2'));
    fireEvent.click(square('e4'));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'e2', to: 'e4' });
  });
  it('destaca destinos e solicita um único lance sem clique prévio', () => {
    const { onMove } = setup();
    start();
    expect(square('e4')).toHaveAccessibleName('e4 vazia destino legal');
    pointer(board(), 'pointerup', 450, 450);
    fireEvent.click(square('e2'), { detail: 1 });
    pointer(board(), 'pointerup', 450, 450);
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'e2', to: 'e4' });
    expect(square('e2')).toHaveAttribute('aria-pressed', 'false');
  });
  it('mantém cliques quando não ultrapassa o limiar de arraste', () => {
    const { onMove } = setup();
    pointer(square('e2'), 'pointerdown', 450, 650);
    pointer(board(), 'pointermove', 452, 651);
    pointer(board(), 'pointerup', 452, 651);
    fireEvent.click(square('e2'));
    fireEvent.click(square('e4'));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'e2', to: 'e4' });
  });
  it.each([
    [450, 350],
    [450, 650],
    [-1, 450],
    [800, 450],
    [450, -1],
    [450, 800],
  ])('não joga ao soltar em destino inválido ou fora (%s, %s)', (x, y) => {
    const { onMove } = setup();
    start();
    pointer(board(), 'pointerup', x, y);
    expect(onMove).not.toHaveBeenCalled();
    expect(square('e2')).toHaveAccessibleName('e2 peão branco');
  });
  it.each(['escape', 'blur', 'pointercancel', 'lostpointercapture', 'hidden'])(
    'cancela por %s',
    (reason) => {
      const { onMove } = setup();
      start();
      if (reason === 'escape') fireEvent.keyDown(window, { key: 'Escape' });
      else if (reason === 'blur') fireEvent(window, new Event('blur'));
      else if (reason === 'hidden') {
        const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        fireEvent(document, new Event('visibilitychange'));
        hidden.mockRestore();
      } else pointer(board(), reason, 450, 450);
      pointer(board(), 'pointerup', 450, 450);
      expect(onMove).not.toHaveBeenCalled();
    },
  );
  it.each(['position', 'disabled', 'human'])('descarta gesto antigo ao mudar %s', (change) => {
    const { onMove, rerender, props } = setup();
    start();
    rerender(
      <ChessBoard
        {...props}
        position={change === 'position' ? { moves: [{ from: 'd2', to: 'd4' }] } : props.position}
        human={change === 'human' ? 'b' : 'w'}
        disabled={change === 'disabled'}
      />,
    );
    pointer(board(), 'pointerup', 450, 450);
    expect(onMove).not.toHaveBeenCalled();
  });
  it('ignora oponente, casas vazias, botão secundário e bloqueio', () => {
    const { onMove, rerender, props } = setup();
    for (const from of ['e7', 'e4']) {
      start(from);
      pointer(board(), 'pointerup', 450, 450);
    }
    pointer(square('e2'), 'pointerdown', 450, 650, { button: 2 });
    pointer(board(), 'pointermove', 450, 450);
    pointer(board(), 'pointerup', 450, 450);
    rerender(<ChessBoard {...props} disabled />);
    start();
    pointer(board(), 'pointerup', 450, 450);
    expect(onMove).not.toHaveBeenCalled();
  });
  it.each<PieceSet>(['classic', 'geometric', 'club'])(
    'usa o conjunto %s na peça flutuante',
    (set) => {
      render(
        <PieceAppearanceProvider value={set}>
          <ChessBoard position={{ moves: [] }} human="w" disabled={false} onMove={vi.fn()} />
        </PieceAppearanceProvider>,
      );
      start();
      const copies = document.querySelectorAll(`svg[data-piece-set="${set}"]`);
      expect(copies).toHaveLength(33);
      expect(copies[copies.length - 1]?.parentElement).toHaveAttribute('aria-hidden', 'true');
      pointer(board(), 'pointercancel', 450, 450);
      expect(document.querySelectorAll(`svg[data-piece-set="${set}"]`)).toHaveLength(32);
    },
  );
  it('captura a origem antes do limiar e limpa ao soltar fora', () => {
    setup();
    pointer(square('e2'), 'pointerdown', 450, 650);
    expect(square('e2').hasPointerCapture(1)).toBe(true);
    pointer(board(), 'pointerup', -10, -10);
    expect(square('e2').hasPointerCapture(1)).toBe(false);
    pointer(board(), 'pointermove', 450, 450);
    expect(square('e4')).toHaveAccessibleName('e4 vazia');
  });
  it('aceita teclado imediatamente após cancelar fora do tabuleiro', () => {
    const { onMove } = setup();
    start();
    pointer(board(), 'pointerup', -10, -10);
    fireEvent.click(square('e2'), { detail: 0 });
    fireEvent.click(square('e4'), { detail: 0 });
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'e2', to: 'e4' });
  });
  it('mapeia casas com pretas embaixo', () => {
    const { onMove } = setup({ moves: [{ from: 'e2', to: 'e4' }] }, 'b');
    start('e7');
    pointer(board(), 'pointerup', 350, 450);
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'e7', to: 'e5' });
  });
  it('aguarda escolha explícita da promoção e permite cancelar', () => {
    const { onMove } = setup({ moves: [], initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' });
    start('a7');
    pointer(board(), 'pointerup', 50, 50);
    expect(onMove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar promoção' }));
    start('a7');
    pointer(board(), 'pointerup', 50, 50);
    fireEvent.click(screen.getByRole('button', { name: 'cavalo' }));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from: 'a7', to: 'a8', promotion: 'n' });
  });
  it.each([
    ['4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4', 'd5', 350, 350],
    ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5', 'd6', 350, 250],
    ['4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1', 'g1', 650, 750],
  ])('reutiliza legalidade para captura, en passant e roque: %s', (initialFen, from, to, x, y) => {
    const { onMove } = setup({ initialFen, moves: [] });
    start(from);
    pointer(board(), 'pointerup', Number(x), Number(y));
    expect(onMove).toHaveBeenCalledExactlyOnceWith({ from, to });
  });
});

describe('arraste com fila de pré-movimentos', () => {
  function planning(position: Position, human: 'w' | 'b') {
    const onMove = vi.fn();
    const enqueue = vi.fn();
    function Board() {
      const [items, setItems] = useState<Premove[]>([]);
      return (
        <>
          <ChessBoard
            position={position}
            human={human}
            disabled={false}
            onMove={onMove}
            premoves={{
              items,
              enqueue: (move) => {
                enqueue(move);
                setItems((queue) => [...queue, move]);
              },
              clear: () => setItems([]),
            }}
          />
          <button onClick={() => setItems([])}>Limpar fila de teste</button>
        </>
      );
    }
    render(<Board />);
    vi.spyOn(board(), 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 800,
      right: 800,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    function drop(from: string, to: string) {
      start(from);
      const files = human === 'w' ? 'abcdefgh' : 'hgfedcba';
      const ranks = human === 'w' ? '87654321' : '12345678';
      pointer(
        board(),
        'pointerup',
        files.indexOf(to[0]!) * 100 + 50,
        ranks.indexOf(to[1]!) * 100 + 50,
      );
      fireEvent.click(square(from), { detail: 1 });
    }
    return { onMove, enqueue, drop };
  }
  it.each(['w', 'b'] as const)(
    'enfileira a mesma peça projetada por arraste na orientação %s',
    (human) => {
      const position: Position = { moves: human === 'w' ? [{ from: 'e2', to: 'e4' }] : [] };
      const { enqueue, onMove, drop } = planning(position, human);
      const [from, via, to] = human === 'w' ? ['g1', 'f3', 'g5'] : ['b8', 'c6', 'b4'];
      drop(from, via);
      expect(square(via)).toHaveAccessibleName(
        `${via} cavalo ${human === 'w' ? 'branco' : 'preto'} pré-movimentos 1`,
      );
      drop(via, to);
      expect(enqueue).toHaveBeenNthCalledWith(1, { from, to: via, pieceId: from });
      expect(enqueue).toHaveBeenNthCalledWith(2, { from: via, to, pieceId: from });
      expect(onMove).not.toHaveBeenCalled();
      start(to);
      fireEvent.click(screen.getByRole('button', { name: 'Limpar fila de teste' }));
      pointer(board(), 'pointerup', 450, 450);
      expect(enqueue).toHaveBeenCalledTimes(2);
      expect(board()).toHaveAttribute('data-dragging', 'false');
    },
  );
  it('enfileira recaptura sobre peça própria sem legalidade atual', () => {
    const { enqueue, onMove, drop } = planning(
      {
        moves: [
          { from: 'd2', to: 'd4' },
          { from: 'e7', to: 'e5' },
          { from: 'g1', to: 'f3' },
        ],
      },
      'w',
    );
    drop('d1', 'd4');
    expect(enqueue).toHaveBeenCalledExactlyOnceWith({ from: 'd1', to: 'd4', pieceId: 'd1' });
    expect(onMove).not.toHaveBeenCalled();
  });
  it('mantém promoção antecipada explícita após soltar o peão', () => {
    const { enqueue, onMove, drop } = planning(
      { initialFen: '4k3/P7/8/8/8/8/8/4K3 b - - 0 1', moves: [] },
      'w',
    );
    drop('a7', 'a8');
    expect(enqueue).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'cavalo' }));
    expect(enqueue).toHaveBeenCalledExactlyOnceWith({
      from: 'a7',
      to: 'a8',
      pieceId: 'a7',
      promotion: 'n',
    });
    expect(onMove).not.toHaveBeenCalled();
  });
});
