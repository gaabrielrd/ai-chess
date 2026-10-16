import { parseClock, type GameClock } from './timeControl';
import { isAiConfiguration, type Thinking } from '@/features/ai-player';
import { replay, type Color, type Outcome, type Ply } from '@/features/chess';

export interface RemotePly extends Ply {
  san: string;
  source: 'human' | 'ai';
  at: string;
  explanation?: string;
  model?: string;
  thinking?: Thinking;
}
export interface RemoteGame {
  clock?: GameClock | null;
  version: 1;
  id: string;
  ownerUid: string;
  human: Color;
  revision: number;
  createdAt: string;
  lastMoveAt: string;
  updatedAt: string;
  status: 'active' | 'finished';
  model: string;
  thinking: Thinking;
  settingsRevision?: number;
  moves: RemotePly[];
  outcome: Outcome | null;
  message: string;
  drawOffer: 'human' | 'computer' | null;
  computerOfferedAt: number | null;
  ai: {
    phase: 'idle' | 'thinking' | 'error';
    attempts: number;
    leaseUntil?: number;
    error?: string;
    model?: string;
    thinking?: Thinking;
  };
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Formato de partida incompatível.');
  return value as Record<string, unknown>;
}
function text(value: unknown, max = 500): string {
  if (typeof value !== 'string' || value.length > max)
    throw new Error('Formato de partida incompatível.');
  return value;
}
function date(value: unknown) {
  const result = text(value, 40);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Data da partida inválida.');
  return result;
}
export function parseRemoteGame(value: unknown, id: string, ownerUid: string): RemoteGame {
  const data = record(value),
    ai = record(data.ai);
  if (
    data.version !== 1 ||
    data.id !== id ||
    data.ownerUid !== ownerUid ||
    (data.human !== 'w' && data.human !== 'b') ||
    !Number.isSafeInteger(data.revision) ||
    Number(data.revision) < 0 ||
    !Array.isArray(data.moves) ||
    !isAiConfiguration(data.model, data.thinking) ||
    (data.settingsRevision !== undefined &&
      (!Number.isSafeInteger(data.settingsRevision) || Number(data.settingsRevision) < 0)) ||
    ((ai.model !== undefined || ai.thinking !== undefined) &&
      !isAiConfiguration(ai.model, ai.thinking)) ||
    typeof ai.phase !== 'string' ||
    !['idle', 'thinking', 'error'].includes(ai.phase) ||
    !Number.isInteger(ai.attempts) ||
    Number(ai.attempts) < 0 ||
    Number(ai.attempts) > 3 ||
    typeof data.status !== 'string' ||
    !['active', 'finished'].includes(data.status) ||
    (data.drawOffer !== null && data.drawOffer !== 'human' && data.drawOffer !== 'computer') ||
    (data.computerOfferedAt !== null &&
      (!Number.isSafeInteger(data.computerOfferedAt) || Number(data.computerOfferedAt) < 0))
  )
    throw new Error('Formato de partida incompatível.');
  const chess = replay({ moves: [] }).chess;
  const moves: RemotePly[] = data.moves.map((raw: unknown) => {
    const move = record(raw);
    if (
      (move.source !== 'human' && move.source !== 'ai') ||
      (move.source === 'human') !== (chess.turn() === data.human)
    )
      throw new Error('Histórico incompatível.');
    const legal = chess
      .moves({ verbose: true })
      .find(
        (candidate) =>
          candidate.from === move.from &&
          candidate.to === move.to &&
          candidate.promotion === move.promotion,
      );
    if (!legal || legal.san !== move.san) throw new Error('Histórico contém movimento inválido.');
    chess.move(legal);
    if (
      move.source === 'ai' &&
      (!isAiConfiguration(move.model, move.thinking) || !text(move.explanation, 400).trim())
    )
      throw new Error('Resposta da IA incompatível.');
    return {
      from: legal.from,
      to: legal.to,
      ...(legal.promotion ? { promotion: legal.promotion } : {}),
      san: legal.san,
      source: move.source,
      at: date(move.at),
      ...(move.source === 'ai'
        ? {
            explanation: text(move.explanation, 400),
            model: move.model as string,
            thinking: move.thinking as Thinking,
          }
        : {}),
    };
  });
  let outcome: Outcome | null = null;
  if (data.outcome !== null) {
    const result = record(data.outcome);
    if (result.winner !== null && result.winner !== 'w' && result.winner !== 'b')
      throw new Error('Resultado inválido.');
    outcome = { winner: result.winner, reason: text(result.reason, 100) };
  }
  if (
    (data.status === 'finished') !== (outcome !== null) ||
    (ai.phase === 'thinking' &&
      (typeof ai.leaseUntil !== 'number' || !Number.isFinite(ai.leaseUntil)))
  )
    throw new Error('Estado da partida incompatível.');
  return {
    clock: parseClock(data.clock, chess.turn(), !!outcome),
    version: 1,
    id,
    ownerUid,
    human: data.human,
    revision: Number(data.revision),
    createdAt: date(data.createdAt),
    lastMoveAt: date(data.lastMoveAt),
    updatedAt: date(data.updatedAt),
    status: outcome ? 'finished' : 'active',
    moves,
    model: data.model as string,
    thinking: data.thinking,
    settingsRevision: Number(data.settingsRevision ?? 0),
    outcome,
    drawOffer: data.drawOffer,
    computerOfferedAt: data.computerOfferedAt as number | null,
    message: text(data.message),
    ai: {
      ...(isAiConfiguration(ai.model, ai.thinking)
        ? { model: ai.model as string, thinking: ai.thinking }
        : {}),
      phase: ai.phase as RemoteGame['ai']['phase'],
      attempts: Number(ai.attempts),
      ...(ai.phase === 'thinking' ? { leaseUntil: Number(ai.leaseUntil) } : {}),
      ...(ai.phase === 'error' ? { error: text(ai.error) } : {}),
    },
  };
}
