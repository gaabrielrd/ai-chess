import { expect, it } from 'vitest';
import { premoveDestinations, projectPremoves, type Premove } from '../model/premove';
import { legalMoves, type Position } from '../model/position';

it('projeta peças próprias por vários lances sem criar um histórico ilegal', () => {
  const position: Position = { moves: [] };
  const queue: Premove[] = [
    { from: 'e2', to: 'd3', pieceId: 'e2' },
    { from: 'd3', to: 'd4', pieceId: 'e2' },
  ];
  const projected = projectPremoves(position, queue);
  expect(projected.get('d4')).toMatchObject({ type: 'p', id: 'e2' });
  expect(projected.has('e2')).toBe(false);
  expect(position.moves).toEqual([]);
  expect(legalMoves(position).some((move) => move.to === 'd3' && move.from === 'e2')).toBe(false);
  expect(projectPremoves(position, [{ from: 'e2', to: 'e4', pieceId: 'a2' }]).has('e2')).toBe(true);
});

it('aceita geometria sem exigir caminho livre, destino vazio ou segurança do rei', () => {
  const pieces = projectPremoves({ moves: [] });
  expect(premoveDestinations('a1', pieces.get('a1')!)).toContain('a8');
  expect(premoveDestinations('c1', pieces.get('c1')!)).toContain('h6');
  expect(premoveDestinations('d1', pieces.get('d1')!)).toContain('d8');
  expect(premoveDestinations('b1', pieces.get('b1')!)).toContain('c3');
  expect(premoveDestinations('b1', pieces.get('b1')!)).not.toContain('b4');
  expect(premoveDestinations('e1', pieces.get('e1')!)).toEqual(
    expect.arrayContaining(['e2', 'g1', 'c1']),
  );
  expect(premoveDestinations('e2', pieces.get('e2')!)).toEqual(
    expect.arrayContaining(['d3', 'e3', 'f3', 'e4']),
  );
  expect(premoveDestinations('e7', pieces.get('e7')!)).toEqual(
    expect.arrayContaining(['d6', 'e6', 'f6', 'e5']),
  );
  expect(premoveDestinations('e7', pieces.get('e7')!)).not.toContain('e8');
});

it('preserva identidade após captura en passant, roque e promoção reais', () => {
  const ep = projectPremoves({
    moves: [
      { from: 'e2', to: 'e4' },
      { from: 'a7', to: 'a6' },
      { from: 'e4', to: 'e5' },
      { from: 'd7', to: 'd5' },
      { from: 'e5', to: 'd6' },
    ],
  });
  expect(ep.has('d5')).toBe(false);
  expect(ep.get('d6')?.id).toBe('e2');
  const position = { initialFen: 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', moves: [] };
  const castle = projectPremoves({ ...position, moves: [{ from: 'e1', to: 'g1' }] });
  expect(castle.get('f1')?.id).toBe('h1');
  const planned = projectPremoves(position, [{ from: 'e1', to: 'c1', pieceId: 'e1' }]);
  expect(planned.get('d1')?.id).toBe('a1');
  const promotion = projectPremoves({ initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', moves: [] }, [
    { from: 'a7', to: 'a8', promotion: 'n', pieceId: 'a7' },
  ]);
  expect(promotion.get('a8')).toMatchObject({ type: 'n', id: 'a7' });
  expect(
    projectPremoves({
      initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
      moves: [{ from: 'a7', to: 'a8', promotion: 'q' }],
    }).get('a8')?.type,
  ).toBe('q');
});
