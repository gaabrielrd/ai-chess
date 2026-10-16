import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { CapturedPieces } from '../components/CapturedPieces';
import { replay, type Position } from '../model/position';

function position(moves: string[], initialFen?: string): Position {
  const chess = new Chess(initialFen);
  return {
    initialFen,
    moves: moves.map((uci) => {
      const move = chess.move(uci);
      return {
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {}),
      };
    }),
  };
}

it('atribui capturas a quem capturou e restaura pelo histórico', () => {
  const saved = position(['e2e4', 'd7d5', 'e4d5', 'd8d5']);
  const { captured } = replay(saved);
  expect(captured).toEqual({ w: ['p'], b: ['p'] });
  render(
    <>
      <CapturedPieces pieces={captured.w} by="w" player="Você" />
      <CapturedPieces pieces={captured.b} by="b" player="Gemini" />
    </>,
  );
  expect(
    within(screen.getByRole('list', { name: 'Peças capturadas por Você' })).getByRole('listitem', {
      name: 'peão preto',
    }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole('list', { name: 'Peças capturadas por Gemini' })).getByRole(
      'listitem',
      { name: 'peão branco' },
    ),
  ).toBeInTheDocument();
});

it('inclui captura en passant', () => {
  expect(replay(position(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'])).captured).toEqual({
    w: ['p'],
    b: [],
  });
});

it('registra captura na promoção e o tipo promovido quando capturado', () => {
  expect(replay(position(['a7b8q', 'b1b8'], '1r5k/P7/8/8/8/8/7K/1r6 w - - 0 1')).captured).toEqual({
    w: ['r'],
    b: ['q'],
  });
});

it('não considera peças ausentes no FEN inicial como capturadas e remove captura revertida', () => {
  expect(replay({ initialFen: '7k/8/8/8/8/8/8/K7 w - - 0 1', moves: [] }).captured).toEqual({
    w: [],
    b: [],
  });
  const view = render(<CapturedPieces pieces={['p', 'q', 'p']} by="b" player="Você" />);
  expect(screen.getAllByRole('listitem').map((item) => item.getAttribute('aria-label'))).toEqual([
    'dama branca',
    'peão branco',
    'peão branco',
  ]);
  view.rerender(<CapturedPieces pieces={[]} by="b" player="Você" />);
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});
