import { type Chess, type Move, type PieceSymbol } from 'chess.js';
import { replay, type Position, type Ply, type Color } from '@/features/chess/worker';

export const LOCAL_DIFFICULTIES = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Médio' },
  { value: 'hard', label: 'Difícil' },
] as const;
export type LocalDifficulty = (typeof LOCAL_DIFFICULTIES)[number]['value'];
export const DEFAULT_DIFFICULTY: LocalDifficulty = 'medium';
const depths = { easy: 1, medium: 2, hard: 3 };
const values: Record<PieceSymbol, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;
const LIMIT = new Error('Limite de busca atingido.');

function evaluate(chess: Chess) {
  let score = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece) continue;
      const file = piece.square.charCodeAt(0) - 97;
      const rank = Number(piece.square[1]) - 1;
      const advance = piece.color === 'w' ? rank : 7 - rank;
      const center = 7 - Math.abs(file - 3.5) - Math.abs(rank - 3.5);
      const positional = piece.type === 'p' ? advance * 8 : piece.type === 'k' ? 0 : center * 6;
      score += (piece.color === 'w' ? 1 : -1) * (values[piece.type] + positional);
    }
  }
  return score * (chess.turn() === 'w' ? 1 : -1);
}
function ordered(moves: Move[]) {
  const priority = (move: Move) =>
    (move.captured ? values[move.captured] * 10 - values[move.piece] : 0) +
    (move.promotion ? values[move.promotion] : 0);
  return moves.sort((a, b) => priority(b) - priority(a));
}

interface SearchResult {
  move: Ply | null;
  score: number;
  depth: number;
}
interface SearchOptions {
  maxDepth?: number;
  unlimited?: boolean;
  onIteration?: (result: SearchResult) => void;
  checkpoint?: () => Promise<void>;
}
// Cooperative search yields between small batches; callers can cancel stale positions.
async function searchPosition(
  position: Position,
  difficulty: LocalDifficulty,
  signal?: AbortSignal,
  options: SearchOptions = {},
): Promise<SearchResult> {
  const { chess, repetitions } = replay(position);
  const counts = new Map<string, number>();
  const key = () => chess.fen().split(' ').slice(0, 4).join(' ');
  for (const move of chess.history({ verbose: true })) {
    const before = move.before.split(' ').slice(0, 4).join(' ');
    counts.set(before, (counts.get(before) ?? 0) + 1);
  }
  counts.set(key(), (counts.get(key()) ?? 0) + 1);
  function push(move: Move) {
    chess.move(move);
    counts.set(key(), (counts.get(key()) ?? 0) + 1);
  }
  function pop() {
    const positionKey = key();
    const remaining = counts.get(positionKey)! - 1;
    if (remaining === 0) counts.delete(positionKey);
    else counts.set(positionKey, remaining);
    chess.undo();
  }
  const roots = ordered(chess.moves({ verbose: true }));
  if (
    !roots.length ||
    chess.isInsufficientMaterial() ||
    repetitions >= 5 ||
    Number(chess.fen().split(' ')[4]) >= 150
  )
    return { move: null, score: chess.isCheckmate() ? -MATE : 0, depth: 0 };
  const deadline = performance.now() + 1200;
  let nodes = 0;
  let best: Ply = roots[0]!;
  let bestScore = 0;
  let completedDepth = 0;
  async function checkpoint(depth: number) {
    signal?.throwIfAborted();
    if (++nodes % 64 === 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      await options.checkpoint?.();
      signal?.throwIfAborted();
    }
    if (!options.unlimited && depth > 1 && (nodes > 10000 || performance.now() > deadline))
      throw LIMIT;
  }
  async function search(
    depth: number,
    alpha: number,
    beta: number,
    ply: number,
    iteration: number,
  ): Promise<number> {
    await checkpoint(iteration);
    const moves = chess.moves({ verbose: true });
    if (!moves.length) return chess.isCheck() ? -MATE + ply : 0;
    if (
      chess.isInsufficientMaterial() ||
      counts.get(key())! >= 5 ||
      Number(chess.fen().split(' ')[4]) >= 150
    )
      return 0;
    if (depth === 0) return evaluate(chess);
    let score = -Infinity;
    for (const move of ordered(moves)) {
      push(move);
      let next: number;
      try {
        next = -(await search(depth - 1, -beta, -alpha, ply + 1, iteration));
      } finally {
        pop();
      }
      score = Math.max(score, next);
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return score;
  }
  for (let depth = 1; depth <= (options.maxDepth ?? depths[difficulty]); depth++) {
    let score = -Infinity;
    let candidate = best;
    try {
      for (const move of roots) {
        push(move);
        let next: number;
        try {
          next = -(await search(depth - 1, -Infinity, -score, 1, depth));
        } finally {
          pop();
        }
        if (next > score) {
          score = next;
          candidate = move;
        }
      }
      best = candidate;
      bestScore = score;
      completedDepth = depth;
      options.onIteration?.({ move: best, score: bestScore, depth });
      if (options.unlimited && Math.abs(score) > MATE - 100) break;
    } catch (error) {
      if (error !== LIMIT) throw error;
      break;
    }
  }
  signal?.throwIfAborted();
  return {
    move: {
      from: best.from,
      to: best.to,
      ...(best.promotion ? { promotion: best.promotion } : {}),
    },
    score: bestScore,
    depth: completedDepth,
  };
}

export async function engineMove(
  position: Position,
  difficulty: LocalDifficulty,
  signal?: AbortSignal,
): Promise<Ply> {
  const result = await searchPosition(position, difficulty, signal);
  if (!result.move) throw new Error('Não há movimentos legais para uma partida ativa.');
  return result.move;
}

export type PositionEvaluation =
  | { kind: 'score'; pawns: number }
  | { kind: 'mate'; winner: Color; moves: number }
  | { kind: 'draw' };

// Scores use the white perspective, independent of the player or difficulty.
export async function analyzePosition(
  position: Position,
  signal?: AbortSignal,
): Promise<PositionEvaluation> {
  signal?.throwIfAborted();
  const { chess } = replay(position);
  const result = await searchPosition(position, 'medium', signal);
  signal?.throwIfAborted();
  return positionEvaluation(result, chess.turn());
}
function positionEvaluation(result: SearchResult, turn: Color): PositionEvaluation {
  const whiteScore = result.score * (turn === 'w' ? 1 : -1);
  if (Math.abs(whiteScore) > MATE - 100)
    return {
      kind: 'mate',
      winner: whiteScore > 0 ? 'w' : 'b',
      moves: Math.ceil((MATE - Math.abs(whiteScore)) / 2),
    };
  if (!result.move) return { kind: 'draw' };
  return { kind: 'score', pawns: Math.round(whiteScore) / 100 };
}
export interface EvaluationProgress {
  evaluation: PositionEvaluation;
  depth: number;
}
// Only the dedicated evaluation worker uses the extended search. Game difficulty is unchanged.
export async function deepenPosition(
  position: Position,
  onProgress: (progress: EvaluationProgress) => void,
  signal?: AbortSignal,
  checkpoint?: () => Promise<void>,
): Promise<void> {
  signal?.throwIfAborted();
  const turn = replay(position).chess.turn();
  const result = await searchPosition(position, 'medium', signal, {
    maxDepth: 64,
    unlimited: true,
    checkpoint,
    onIteration: (result) =>
      onProgress({ evaluation: positionEvaluation(result, turn), depth: result.depth }),
  });
  signal?.throwIfAborted();
  if (result.depth === 0) onProgress({ evaluation: positionEvaluation(result, turn), depth: 0 });
}
