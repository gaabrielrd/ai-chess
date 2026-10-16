import {
  createClock,
  expireClock,
  transitionClock,
  type GameClock,
  type TimeControl,
} from './timeControl';
import {
  automaticOutcome,
  canClaimDraw,
  claimableMoves,
  play,
  replay,
  type Color,
  type Outcome,
  type Ply,
  type Position,
} from '@/features/chess';

import { DEFAULT_DIFFICULTY, LOCAL_DIFFICULTIES, type LocalDifficulty } from '@/features/ai-player';

export interface LocalGame extends Position {
  clock?: GameClock | null;
  id: string;
  human: Color;
  difficulty: LocalDifficulty;
  revision: number;
  createdAt: string;
  updatedAt: string;
  lastMoveAt: string;
  moves: (Ply & { san: string; source: 'human' | 'random' | 'engine'; at: string })[];
  outcome: Outcome | null;
  drawOffer: 'human' | 'computer' | null;
  message: string;
  computerOfferedAt: number | null;
}
export function newGame(
  color: 'w' | 'b' | 'random',
  random = Math.random,
  difficulty: LocalDifficulty = DEFAULT_DIFFICULTY,
  timeControl: TimeControl = 'none',
): LocalGame {
  const now = new Date().toISOString();
  return {
    clock: createClock(timeControl, Date.parse(now)),
    id: crypto.randomUUID(),
    human: color === 'random' ? (random() < 0.5 ? 'w' : 'b') : color,
    difficulty,
    revision: 0,
    computerOfferedAt: null,
    createdAt: now,
    updatedAt: now,
    lastMoveAt: now,
    moves: [],
    outcome: null,
    drawOffer: null,
    message: 'Modo local: motor de xadrez neste navegador, sem chamadas de IA.',
  };
}
function assertActive(game: LocalGame) {
  if (game.outcome) throw new Error('A partida já terminou.');
}
function applyMoveGame(
  game: LocalGame,
  move: Ply,
  source: 'human' | 'random' | 'engine',
): LocalGame {
  assertActive(game);
  if (game.drawOffer) throw new Error('Responda à proposta de empate antes de jogar.');
  const humanTurn = replay(game).chess.turn() === game.human;
  if ((source === 'human') !== humanTurn) throw new Error('Aguarde a sua vez.');
  const at = new Date().toISOString();
  const next = {
    ...game,
    moves: [...game.moves, { ...play(game, move), source, at }],
    lastMoveAt: at,
    message:
      source === 'engine'
        ? `Motor local · ${LOCAL_DIFFICULTIES.find((level) => level.value === game.difficulty)!.label}. Nenhuma IA externa foi consultada.`
        : source === 'random'
          ? 'Movimento sorteado entre os legais. Nenhuma IA foi consultada.'
          : 'Movimento salvo.',
  };
  return { ...next, outcome: automaticOutcome(next) };
}
function applyResign(game: LocalGame): LocalGame {
  assertActive(game);
  return {
    ...game,
    drawOffer: null,
    outcome: { winner: game.human === 'w' ? 'b' : 'w', reason: 'Desistência' },
  };
}
function applyOfferDraw(game: LocalGame, by: 'human' | 'computer'): LocalGame {
  assertActive(game);
  if (game.drawOffer) throw new Error('Já existe uma proposta de empate.');
  const humanTurn = replay(game).chess.turn() === game.human;
  if ((by === 'human') !== humanTurn) throw new Error('Ofereça empate na sua vez.');
  return {
    ...game,
    drawOffer: by,
    computerOfferedAt: by === 'computer' ? game.moves.length : game.computerOfferedAt,
    message:
      by === 'human'
        ? 'Aguardando resposta do computador (decisão de empate aleatória).'
        : 'O computador oferece empate (decisão aleatória).',
  };
}
function applyAnswerDraw(game: LocalGame, accepted: boolean): LocalGame {
  assertActive(game);
  if (!game.drawOffer) throw new Error('Não há proposta de empate.');
  return {
    ...game,
    drawOffer: null,
    outcome: accepted ? { winner: null, reason: 'Empate acordado' } : null,
    message: accepted ? 'Empate aceito.' : 'Empate recusado. O turno permanece o mesmo.',
  };
}
function applyClaimDraw(game: LocalGame, intended?: Ply): LocalGame {
  assertActive(game);
  if (game.drawOffer || !canClaimDraw(game, intended))
    throw new Error('Não é possível reivindicar empate nesta posição.');
  return {
    ...game,
    outcome: { winner: null, reason: 'Empate reivindicado' },
    message: 'Empate por repetição ou regra dos 50 movimentos.',
  };
}
export function computerCanClaim(game: LocalGame) {
  return canClaimDraw(game) ? undefined : claimableMoves(game)[0];
}

function timedChange(
  game: LocalGame,
  change: (game: LocalGame) => LocalGame,
  now: number,
): LocalGame {
  assertActive(game);
  const checked = expireClock(game, now);
  if (checked.outcome) return checked;
  const next = change(game);
  return {
    ...next,
    clock: transitionClock(game.clock, next.moves.length > game.moves.length, !!next.outcome, now),
  };
}
export function moveGame(
  game: LocalGame,
  move: Ply,
  source: 'human' | 'random' | 'engine',
  now = Date.now(),
): LocalGame {
  return timedChange(game, () => applyMoveGame(game, move, source), now);
}
export function resign(game: LocalGame, now = Date.now()): LocalGame {
  return timedChange(game, applyResign, now);
}
export function offerDraw(game: LocalGame, by: 'human' | 'computer', now = Date.now()): LocalGame {
  return timedChange(game, () => applyOfferDraw(game, by), now);
}
export function answerDraw(game: LocalGame, accepted: boolean, now = Date.now()): LocalGame {
  return timedChange(game, () => applyAnswerDraw(game, accepted), now);
}
export function claimDraw(game: LocalGame, intended?: Ply, now = Date.now()): LocalGame {
  return timedChange(game, () => applyClaimDraw(game, intended), now);
}
