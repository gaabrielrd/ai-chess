import {
  CircleAlert,
  CloudCheck,
  CloudUpload,
  Handshake,
  HardDrive,
  LoaderCircle,
  ShieldAlert,
  Trophy,
  UserRound,
  WifiOff,
} from 'lucide-react';
import type { RemoteGame } from '../model/remoteGame';
import type { LocalGame } from '../model/localGame';
import styles from './GameActivity.module.css';

export function ModelProcessing({ active }: { active: boolean }) {
  return (
    <svg
      className={`${styles.processing} ${active ? styles.active : ''}`}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <circle className={styles.track} cx="16" cy="16" r="13" />
      <g className={styles.orbit}>
        <circle cx="16" cy="16" r="13" strokeDasharray="16 66" />
      </g>
      <circle className={styles.core} cx="16" cy="16" r="4" />
    </svg>
  );
}

export function GameActivity({
  game,
  humanTurn,
  check,
  synced = true,
  busy,
  waiting,
  failed,
}: {
  game: RemoteGame | LocalGame;
  humanTurn: boolean;
  check: boolean;
  synced?: boolean;
  busy: boolean;
  waiting?: boolean;
  failed: boolean;
}) {
  const local = !('ai' in game);
  const opponent = local ? 'O computador' : 'A IA';
  const outcome = game.outcome;
  const trouble = failed || (!local && game.ai.phase === 'error' && !humanTurn);
  const thinking = !outcome && synced && !busy && !trouble && !humanTurn && !game.drawOffer;
  const label = outcome
    ? outcome.winner === null
      ? 'Empate'
      : outcome.winner === game.human
        ? 'Você venceu'
        : `${opponent} venceu`
    : !synced
      ? 'Aguardando conexão'
      : trouble
        ? 'Não foi possível concluir'
        : game.drawOffer === 'computer'
          ? `${opponent} propôs empate`
          : game.drawOffer === 'human'
            ? 'Aguardando resposta à oferta'
            : busy
              ? 'Confirmando operação'
              : humanTurn
                ? check
                  ? 'Sua vez · Xeque!'
                  : 'Sua vez'
                : local
                  ? 'Computador pensando…'
                  : waiting || game.ai.phase === 'thinking'
                    ? 'Gemini pensando…'
                    : 'Preparando resposta';
  const Icon = outcome
    ? Trophy
    : !synced
      ? WifiOff
      : trouble
        ? CircleAlert
        : game.drawOffer
          ? Handshake
          : busy
            ? LoaderCircle
            : check
              ? ShieldAlert
              : UserRound;
  return (
    <div className={styles.activity}>
      <div role="status" aria-label="Estado da partida" className={styles.state}>
        {thinking ? null : (
          <Icon
            className={`icon icon-sm ${busy && !outcome && synced && !trouble ? styles.spin : ''}`}
            aria-hidden="true"
          />
        )}
        <span>
          {label}
          {outcome && <span className={styles.reason}> · {outcome.reason}</span>}
        </span>
      </div>
    </div>
  );
}

export function GameSaveState({
  synced,
  busy,
  failed,
  storage = 'remote',
}: {
  synced: boolean;
  busy: boolean;
  failed: boolean;
  storage?: 'remote' | 'local';
}) {
  const Icon = !synced
    ? WifiOff
    : failed
      ? CircleAlert
      : storage === 'local'
        ? HardDrive
        : busy
          ? CloudUpload
          : CloudCheck;
  return (
    <div
      role="status"
      aria-label="Salvamento"
      className={`${styles.save} ${failed ? styles.failure : ''}`}
    >
      <Icon
        className={`icon icon-sm ${busy && synced && !failed ? styles.pulse : ''}`}
        aria-hidden="true"
      />
      {!synced ? 'Sem confirmação' : failed ? 'Verifique a operação' : busy ? 'Salvando…' : 'Salvo'}
    </div>
  );
}
