import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EvaluationBar } from '../components/EvaluationBar';
import { analyzePosition, type PositionEvaluation } from '../services/localEngine';

vi.mock('../services/localEngine', async (original) => ({
  ...(await original<typeof import('../services/localEngine')>()),
  analyzePosition: vi.fn(),
}));
const initial = { moves: [] };
beforeEach(() => {
  vi.mocked(analyzePosition).mockReset();
});

describe('barra de avaliação', () => {
  it.each([
    { pawns: 2.5, human: 'w' as const, text: 'Brancas (você)' },
    { pawns: -3.2, human: 'w' as const, text: 'Pretas (computador)' },
    { pawns: 2.5, human: 'b' as const, text: 'Brancas (computador)' },
    { pawns: -3.2, human: 'b' as const, text: 'Pretas (você)' },
  ])(
    'identifica vantagem e orientação em $pawns com humano $human',
    async ({ pawns, human, text }) => {
      vi.mocked(analyzePosition).mockResolvedValue({ kind: 'score', pawns });
      render(<EvaluationBar position={initial} human={human} outcome={null} />);
      const meter = screen.getByRole('meter', { name: 'Vantagem das brancas' });
      expect(
        await screen.findByText(new RegExp(`${text.replace(/[()]/g, '\\$&')} em vantagem`)),
      ).toBeInTheDocument();
      expect(meter).toHaveAttribute('aria-valuenow', String(pawns));
      expect(meter).toHaveAttribute('data-white-at', human === 'w' ? 'bottom' : 'top');
      expect(meter).toHaveStyle({ '--white-share': `${50 + pawns * 5}%` });
    },
  );
  it('mostra carregamento sem apresentar uma avaliação antiga', () => {
    vi.mocked(analyzePosition).mockReturnValue(new Promise(() => {}));
    render(<EvaluationBar position={initial} human="w" outcome={null} />);
    expect(screen.getByText('Analisando posição')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-busy', 'true');
  });
  it.each<PositionEvaluation>([
    { kind: 'score', pawns: 0 },
    { kind: 'score', pawns: -0.02 },
    { kind: 'mate', winner: 'b', moves: 1 },
    { kind: 'mate', winner: 'w', moves: 0 },
    { kind: 'draw' },
  ])('mostra equilíbrio, mate e empate: $kind', async (evaluation) => {
    vi.mocked(analyzePosition).mockResolvedValue(evaluation);
    render(<EvaluationBar position={initial} human="w" outcome={null} />);
    const text =
      evaluation.kind === 'score'
        ? /Posição equilibrada/
        : evaluation.kind === 'draw'
          ? /Posição empatada/
          : evaluation.moves === 0
            ? /xeque-mate/
            : /mate em 1/;
    expect(await screen.findByText(text)).toBeInTheDocument();
    if (evaluation.kind === 'score') expect(screen.getByText('0.0')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-busy', 'false');
  });
  it('limita apenas a escala visual, mantendo a pontuação real', async () => {
    vi.mocked(analyzePosition).mockResolvedValue({ kind: 'score', pawns: 25 });
    render(<EvaluationBar position={initial} human="w" outcome={null} />);
    expect(await screen.findByText('+25.0')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '10');
  });
  it.each([null, 'w', 'b'] as const)('prioriza resultado encerrado com vencedor %s', (winner) => {
    render(
      <EvaluationBar
        position={initial}
        human="w"
        outcome={{ winner, reason: winner ? 'Desistência' : 'Empate acordado' }}
      />,
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('meter')).toHaveAttribute(
      'aria-valuenow',
      String(winner === null ? 0 : winner === 'w' ? 10 : -10),
    );
    expect(analyzePosition).not.toHaveBeenCalled();
  });
  it('isola falha da análise', async () => {
    vi.mocked(analyzePosition).mockRejectedValue(new Error('falha'));
    render(<EvaluationBar position={initial} human="w" outcome={null} />);
    expect(await screen.findByText('Avaliação indisponível')).toBeInTheDocument();
  });
  it('cancela e descarta resultado antigo ao receber posição nova', async () => {
    let resolveOld!: (evaluation: PositionEvaluation) => void;
    vi.mocked(analyzePosition)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveOld = resolve;
          }),
      )
      .mockResolvedValue({ kind: 'score', pawns: -2 });
    const view = render(<EvaluationBar position={initial} human="w" outcome={null} />);
    const signal = vi.mocked(analyzePosition).mock.calls[0]![1]!;
    view.rerender(
      <EvaluationBar position={{ moves: [{ from: 'e2', to: 'e4' }] }} human="w" outcome={null} />,
    );
    expect(signal.aborted).toBe(true);
    expect(await screen.findByText('-2.0')).toBeInTheDocument();
    await act(async () => {
      resolveOld({ kind: 'score', pawns: 9 });
      await Promise.resolve();
    });
    expect(screen.getByText('-2.0')).toBeInTheDocument();
    expect(screen.queryByText('+9.0')).not.toBeInTheDocument();
    view.unmount();
  });
});
