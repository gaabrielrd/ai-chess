import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js';

export type { Color, Square, PieceSymbol };
export interface Ply {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
}
export interface Position {
  moves: readonly Ply[];
  initialFen?: string;
}
export interface Outcome {
  winner: Color | null;
  reason: string;
}

export function replay(position: Position) {
  const chess = new Chess(position.initialFen);
  const captured: Record<Color, PieceSymbol[]> = { w: [], b: [] };
  const repetitions = new Map<string, number>([[chess.hash(), 1]]);
  for (const move of position.moves) {
    const played = chess.move(move);
    if (played.captured) captured[played.color].push(played.captured);
    repetitions.set(chess.hash(), (repetitions.get(chess.hash()) ?? 0) + 1);
  }
  return { chess, captured, repetitions: repetitions.get(chess.hash()) ?? 1 };
}

export function legalMoves(position: Position) {
  return replay(position).chess.moves({ verbose: true });
}

export function play(position: Position, move: Ply) {
  const { chess } = replay(position);
  const result = chess.move(move);
  return {
    from: result.from,
    to: result.to,
    ...(result.promotion ? { promotion: result.promotion } : {}),
    san: result.san,
  };
}

export function automaticOutcome(position: Position): Outcome | null {
  const { chess, repetitions } = replay(position);
  if (chess.isCheckmate())
    return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'Xeque-mate' };
  if (chess.isStalemate()) return { winner: null, reason: 'Afogamento' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'Material insuficiente' };
  if (repetitions >= 5) return { winner: null, reason: 'Repetição quíntupla' };
  if (Number(chess.fen().split(' ')[4]) >= 150)
    return { winner: null, reason: 'Regra dos 75 movimentos' };
  return null;
}

export function canClaimDraw(position: Position, intendedMove?: Ply) {
  const candidate = intendedMove
    ? { ...position, moves: [...position.moves, intendedMove] }
    : position;
  const { chess, repetitions } = replay(candidate);
  return repetitions >= 3 || chess.isDrawByFiftyMoves();
}

export function claimableMoves(position: Position) {
  return legalMoves(position).filter((move) => canClaimDraw(position, move));
}
