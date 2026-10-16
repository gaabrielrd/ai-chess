export { ChessBoard } from './components/ChessBoard';
export {
  replay,
  legalMoves,
  play,
  automaticOutcome,
  canClaimDraw,
  claimableMoves,
} from './model/position';
export type { Ply, Position, Outcome, Color, Square, PieceSymbol } from './model/position';

export { CapturedPieces } from './components/CapturedPieces';

export { BoardPreview } from './components/BoardPreview';
