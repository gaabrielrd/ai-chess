import { useEffect, useState, type CSSProperties } from 'react';
import type { Color, Outcome, Position } from '@/features/chess';
import { analyzePosition, type PositionEvaluation } from '../services/localEngine';
import styles from './EvaluationBar.module.css';

interface Props {
  position: Position;
  human: Color;
  outcome: Outcome | null;
  opponentLabel?: 'computador' | 'IA';
}

export function EvaluationBar(props: Props) {
  // Remount on position/result changes so an old score is never shown as current.
  return (
    <CurrentEvaluation
      key={JSON.stringify([props.position.initialFen, props.position.moves, props.outcome])}
      {...props}
    />
  );
}
function CurrentEvaluation({ position, human, outcome, opponentLabel = 'computador' }: Props) {
  const [evaluation, setEvaluation] = useState<PositionEvaluation | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (outcome) return;
    const controller = new AbortController();
    void analyzePosition(position, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setEvaluation(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [position, outcome]);

  const player = (color: Color) =>
    `${color === 'w' ? 'Brancas' : 'Pretas'} (${color === human ? 'você' : opponentLabel})`;
  let score = 0;
  let label = error ? 'Avaliação indisponível' : 'Analisando posição';
  let short = error ? '—' : '…';
  const loading = !outcome && !evaluation && !error;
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
        data-white-at={human === 'w' ? 'bottom' : 'top'}
        style={{ '--white-share': `${whiteShare}%` } as CSSProperties}
      >
        <div className={styles.white} />
      </div>
      <figcaption className={styles.score} aria-live="polite" aria-atomic="true">
        <span aria-hidden="true">{short}</span>
        <span className={styles.srOnly}>{label}</span>
      </figcaption>
    </figure>
  );
}
