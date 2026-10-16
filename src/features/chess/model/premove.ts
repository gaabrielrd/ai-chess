import {
  replay,
  type Color,
  type PieceSymbol,
  type Ply,
  type Position,
  type Square,
} from './position';

export interface PlannedPiece {
  type: PieceSymbol;
  color: Color;
  id: string;
}
export interface Premove extends Ply {
  pieceId: string;
}

// This map is an input aid, never a legal Position or a source for evaluation.
export function projectPremoves(position: Position, queue: readonly Premove[] = []) {
  const pieces = new Map<Square, PlannedPiece>();
  const { chess } = replay({ ...position, moves: [] });
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece) pieces.set(piece.square, { ...piece, id: piece.square });
    }
  }
  for (const move of position.moves) {
    const played = chess.move(move);
    const piece = pieces.get(move.from)!;
    pieces.delete(move.from);
    if (played.isEnPassant()) pieces.delete(`${move.to[0]}${move.from[1]}` as Square);
    pieces.set(move.to, { ...piece, type: played.promotion ?? piece.type });
    if (played.isKingsideCastle() || played.isQueensideCastle()) {
      const rank = move.from[1];
      const from = `${played.isKingsideCastle() ? 'h' : 'a'}${rank}` as Square;
      const to = `${played.isKingsideCastle() ? 'f' : 'd'}${rank}` as Square;
      pieces.set(to, pieces.get(from)!);
      pieces.delete(from);
    }
  }
  for (const move of queue) {
    const piece = pieces.get(move.from);
    if (!piece || piece.id !== move.pieceId) break;
    pieces.delete(move.from);
    pieces.set(move.to, { ...piece, type: move.promotion ?? piece.type });
    if (piece.type === 'k' && Math.abs(move.to.charCodeAt(0) - move.from.charCodeAt(0)) === 2) {
      const from = `${move.to[0] === 'g' ? 'h' : 'a'}${move.from[1]}` as Square;
      const rook = pieces.get(from);
      if (rook?.type === 'r' && rook.color === piece.color) {
        pieces.delete(from);
        pieces.set(`${move.to[0] === 'g' ? 'f' : 'd'}${move.from[1]}` as Square, rook);
      }
    }
  }
  return pieces;
}

export function premoveDestinations(from: Square, piece: PlannedPiece): Square[] {
  const destinations: Square[] = [];
  for (const file of 'abcdefgh') {
    for (const rank of '12345678') {
      const to = `${file}${rank}` as Square;
      const dx = Math.abs(file.charCodeAt(0) - from.charCodeAt(0));
      const dy = Math.abs(Number(rank) - Number(from[1]));
      if (!dx && !dy) continue;
      const forward = (Number(rank) - Number(from[1])) * (piece.color === 'w' ? 1 : -1);
      const valid = {
        n: dx * dy === 2,
        b: dx === dy,
        r: dx === 0 || dy === 0,
        q: dx === dy || dx === 0 || dy === 0,
        k:
          Math.max(dx, dy) === 1 ||
          (from === (piece.color === 'w' ? 'e1' : 'e8') && dy === 0 && dx === 2),
        p:
          (forward === 1 && dx <= 1) ||
          (forward === 2 && dx === 0 && from[1] === (piece.color === 'w' ? '2' : '7')),
      }[piece.type];
      if (valid) destinations.push(to);
    }
  }
  return destinations;
}
