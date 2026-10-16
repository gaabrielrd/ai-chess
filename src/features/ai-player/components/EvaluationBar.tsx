import { useEffect, useState, type CSSProperties } from 'react';
import type { Color, Outcome, Position } from '@/features/chess';
import type { PositionEvaluation } from '../services/localEngine';
import { evaluateInBackground } from '../services/progressiveEvaluation';
import styles from './EvaluationBar.module.css';

interface Props {
  position: Position;
  human: Color;
  outcome: Outcome | null;
  opponentLabel?: 'computador' | 'IA';
}

export function EvaluationBar({ position, human, outcome, opponentLabel = 'computador' }: Props) {
  const positionKey = JSON.stringify({
    initialFen: position.initialFen,
    moves: position.moves.map(({ from, to, promotion }) => ({ from, to, promotion })),
  });
  const finished = outcome !== null;
  const [analysis, setAnalysis] = useState<{
    key: string;
    evaluation: PositionEvaluation | null;
    error: boolean;
    depth: number;
    deepening: boolean;
  }>({ key: '', evaluation: null, error: false, depth: 0, deepening: false });
  useEffect(() => {
    if (finished) return;
    const controller = new AbortController();
    const snapshot = JSON.parse(positionKey) as Position;
    void evaluateInBackground(snapshot, controller.signal, ({ evaluation, depth }) => {
      if (!controller.signal.aborted)
        setAnalysis((previous) => {
          if (previous.key === positionKey && depth < previous.depth) return previous;
          return { key: positionKey, evaluation, depth, deepening: true, error: false };
        });
    })
      .then(() => {
        if (!controller.signal.aborted)
          setAnalysis((previous) => ({ ...previous, deepening: false }));
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAnalysis((previous) => ({
            ...previous,
            key: positionKey,
            depth: previous.key === positionKey ? previous.depth : 0,
            deepening: false,
            error: true,
          }));
        }
      });
    return () => controller.abort();
  }, [positionKey, finished]);
  const evaluation = analysis.evaluation;
  const error = analysis.key === positionKey && analysis.error;
  const player = (color: Color) =>
    `${color === 'w' ? 'Brancas' : 'Pretas'} (${color === human ? 'você' : opponentLabel})`;
  let score = 0;
  let label = error ? 'Avaliação indisponível' : 'Analisando posição';
  let short = error ? '—' : '…';
  const loading = !finished && analysis.key !== positionKey;
  if (outcome) {
    score = outcome.winner === null ? 0 : outcome.winner === 'w' ? 10 : -10;
    label =
      outcome.winner === null
        ? `Empate: ${outcome.reason}`
        : `${player(outcome.winner)} venceram: ${outcome.reason}`;
    short = outcome.winner === null ? '½–½' : outcome.winner === 'w' ? '1–0' : '0–1';
  } else if (evaluation?.kind === 'mate') {
    score = evaluation.winner === 'w' ? 10 : -10;
    short = `M${evaluation.moves}`;
    label = `${player(evaluation.winner)}: ${evaluation.moves === 0 ? 'xeque-mate' : `mate em ${evaluation.moves}`}`;
  } else if (evaluation?.kind === 'draw') {
    short = '½–½';
    label = 'Posição empatada';
  } else if (evaluation?.kind === 'score') {
    score = Math.max(-10, Math.min(10, evaluation.pawns));
    const display = Math.abs(evaluation.pawns) < 0.05 ? 0 : evaluation.pawns;
    short = `${display > 0 ? '+' : ''}${display.toFixed(1)}`;
    label =
      Math.abs(evaluation.pawns) < 0.2
        ? 'Posição equilibrada'
        : `${player(evaluation.pawns > 0 ? 'w' : 'b')} em vantagem`;
    label += `; avaliação ${short} peões na perspectiva das brancas`;
  }
  if (!outcome && evaluation) {
    if (loading) label += '; atualizando avaliação, valor da posição anterior';
    else if (error) label = 'Avaliação indisponível; exibindo última avaliação: ' + label;
  }
  if (!outcome && !loading && evaluation && analysis.depth > 0) {
    label += `; profundidade ${analysis.depth} meios-lances`;
    if (!error && analysis.deepening) label += '; aprofundando análise';
  }
  const whiteShare = 50 + score * 5;
  return (
    <figure
      className={styles.evaluation}
      aria-label="Avaliação da posição"
      title={`${label}. Estimativa do motor local em peões; positivo favorece brancas, negativo favorece pretas.`}
    >
      <div
        className={styles.bar}
        role="meter"
        aria-label="Vantagem das brancas"
        aria-valuemin={-10}
        aria-valuemax={10}
        aria-valuenow={score}
        aria-valuetext={label}
        aria-busy={loading}
        data-depth={!finished && !loading ? analysis.depth : 0}
        data-deepening={!finished && !loading && analysis.deepening}
        data-white-at={human === 'w' ? 'bottom' : 'top'}
        style={{ '--white-share': `${whiteShare}%` } as CSSProperties}
      >
        <div className={styles.white} />
      </div>
      <figcaption className={styles.score} aria-live="polite" aria-atomic="true">
        <span aria-hidden="true">{short}</span>
        {!finished && (
          <span className={styles.depth} aria-hidden="true">
            Prof. {loading ? '…' : analysis.depth > 0 ? analysis.depth : '—'}
          </span>
        )}
        <span className={styles.srOnly}>{label}</span>
      </figcaption>
    </figure>
  );
}
