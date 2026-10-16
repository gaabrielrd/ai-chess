import { Play } from 'lucide-react';
import type { Color } from '@/features/chess';
import { formatTime, remainingTime, type GameClock, TIME_CONTROLS } from '../model/timeControl';
import styles from './PlayerClock.module.css';

export function PlayerClock({
  clock,
  color,
  now,
}: {
  clock?: GameClock | null;
  color: Color;
  now: number;
}) {
  if (!clock) return null;
  const active = clock.active === color;
  const time = formatTime(remainingTime(clock, color, now));
  return (
    <span
      role="timer"
      aria-live="off"
      aria-label={`Tempo das ${color === 'w' ? 'brancas' : 'pretas'}: ${time}${active ? ', em andamento' : ''}`}
      className={`${styles.clock} ${active ? styles.active : ''}`}
      title={`${TIME_CONTROLS.find((entry) => entry.value === clock.preset)!.label} · ${clock.active ? 'O relógio continua ao sair' : 'Relógio encerrado'}`}
    >
      {active && <Play className="icon icon-sm" aria-hidden="true" />}
      {time}
    </span>
  );
}
