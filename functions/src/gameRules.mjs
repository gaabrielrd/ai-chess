import { transitionClock } from './timeControl.mjs';
import { Chess } from 'chess.js';
import { HttpsError } from 'firebase-functions/v2/https';
import { GAME_MODEL } from './models.mjs';

export function invalid(message) {
  return new HttpsError('failed-precondition', message);
}
export function gamePosition(game) {
  const chess = new Chess();
  const repetitions = new Map([[chess.hash(), 1]]);
  for (const ply of game.moves) {
    chess.move(ply);
    repetitions.set(chess.hash(), (repetitions.get(chess.hash()) ?? 0) + 1);
  }
  return { chess, repetitions };
}
export function outcome(game) {
  const { chess, repetitions } = gamePosition(game);
  if (chess.isCheckmate())
    return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'Xeque-mate' };
  if (chess.isStalemate()) return { winner: null, reason: 'Afogamento' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'Material insuficiente' };
  if (repetitions.get(chess.hash()) >= 5) return { winner: null, reason: 'Repetição quíntupla' };
  if (Number(chess.fen().split(' ')[4]) >= 150)
    return { winner: null, reason: 'Regra dos 75 movimentos' };
  return null;
}
export function canClaim(game, intended) {
  const { chess, repetitions } = gamePosition(game);
  if (intended) {
    chess.move(intended);
    repetitions.set(chess.hash(), (repetitions.get(chess.hash()) ?? 0) + 1);
  }
  return repetitions.get(chess.hash()) >= 3 || chess.isDrawByFiftyMoves();
}
export function appendMove(game, move, source, at, explanation = '') {
  if (game.outcome || game.drawOffer) throw invalid('A partida não aceita movimentos agora.');
  const { chess } = gamePosition(game);
  if ((chess.turn() === game.human) !== (source === 'human')) throw invalid('Aguarde a sua vez.');
  let played;
  try {
    played = chess.move(move);
  } catch {
    throw invalid('Movimento ilegal.');
  }
  const ply = {
    from: played.from,
    to: played.to,
    san: played.san,
    source,
    at,
    ...(played.promotion ? { promotion: played.promotion } : {}),
    ...(source === 'ai'
      ? { explanation, model: game.model ?? GAME_MODEL, thinking: game.thinking ?? 'default' }
      : {}),
  };
  const next = {
    ...game,
    clock: transitionClock(game.clock, true, false, Date.parse(at)),
    moves: [...game.moves, ply],
    lastMoveAt: at,
    ai: { phase: 'idle', attempts: 0 },
    message: source === 'ai' ? explanation : 'Movimento salvo.',
  };
  return { ...next, outcome: outcome(next) };
}

export function aiRequest(game) {
  const { chess } = gamePosition(game);
  const draw = game.drawOffer === 'human';
  return {
    model: game.model ?? GAME_MODEL,
    thinking: game.thinking ?? 'default',
    prompt: `Você joga xadrez contra um humano. FEN: ${chess.fen()}\nHistórico PGN: ${chess.pgn()}\n${draw ? 'O humano ofereceu empate. Decida aceitar ou recusar, sem jogar.' : `Escolha um movimento legal em UCI (promoção obrigatória quando aplicável). ${game.computerOfferedAt === game.moves.length ? 'Não ofereça empate novamente neste turno.' : 'Você pode propor empate em vez de executar o movimento.'}`}\nResponda somente JSON com uma explicação curta em português (até 400 caracteres). Não inclua raciocínio interno.`,
    schema: draw
      ? {
          type: 'object',
          properties: { accept: { type: 'boolean' }, explanation: { type: 'string' } },
          required: ['accept', 'explanation'],
          additionalProperties: false,
        }
      : {
          type: 'object',
          properties: {
            move: {
              type: 'string',
              enum: chess
                .moves({ verbose: true })
                .map((move) => `${move.from}${move.to}${move.promotion ?? ''}`),
            },
            offerDraw: { type: 'boolean' },
            explanation: { type: 'string' },
          },
          required: ['move', 'offerDraw', 'explanation'],
          additionalProperties: false,
        },
  };
}
export function parseTurn(game, text, at) {
  if (typeof text !== 'string' || text.length > 8192) throw new Error('Resposta inválida.');
  const data = JSON.parse(text);
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof data.explanation !== 'string' ||
    !data.explanation.trim() ||
    data.explanation.trim().length > 400
  )
    throw new Error('Resposta inválida.');
  const explanation = data.explanation.trim();
  if (game.drawOffer === 'human') {
    if (
      Object.keys(data).sort().join(',') !== 'accept,explanation' ||
      typeof data.accept !== 'boolean'
    )
      throw new Error('Resposta inválida.');
    return {
      ...game,
      drawOffer: null,
      outcome: data.accept ? { winner: null, reason: 'Empate acordado' } : null,
      message: explanation,
      ai: { phase: 'idle', attempts: 0 },
    };
  }
  if (
    Object.keys(data).sort().join(',') !== 'explanation,move,offerDraw' ||
    typeof data.offerDraw !== 'boolean' ||
    typeof data.move !== 'string' ||
    !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(data.move)
  )
    throw new Error('Resposta inválida.');
  const move = {
    from: data.move.slice(0, 2),
    to: data.move.slice(2, 4),
    ...(data.move[4] ? { promotion: data.move[4] } : {}),
  };
  // Validate even when the model chooses to offer a draw instead of moving.
  const next = appendMove(game, move, 'ai', at, explanation);
  if (!data.offerDraw) return next;
  if (game.computerOfferedAt === game.moves.length)
    throw new Error('Empate já oferecido neste turno.');
  return {
    ...game,
    drawOffer: 'computer',
    computerOfferedAt: game.moves.length,
    message: explanation,
    ai: { phase: 'idle', attempts: 0 },
  };
}
