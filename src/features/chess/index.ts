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

export { Piece } from './components/Piece';
export { PieceAppearanceProvider } from './model/pieceAppearance';
export type { PieceSet } from './model/pieceAppearance';

export { projectPremoves, premoveDestinations } from './model/premove';
export type { Premove } from './model/premove';
