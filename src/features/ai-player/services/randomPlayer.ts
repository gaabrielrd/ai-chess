import { legalMoves, type Position } from '@/features/chess';

export function randomMove(position: Position, random: () => number = Math.random) {
  const moves = legalMoves(position);
  if (!moves.length) throw new Error('Não há movimentos legais.');
  const sample = random();
  if (!Number.isFinite(sample) || sample < 0 || sample >= 1)
    throw new Error('Fonte aleatória inválida.');
  return moves[Math.floor(sample * moves.length)]!;
}

// Política local explícita: 10% de chance de oferecer e 50% de aceitar empate.
export function randomDrawDecision(kind: 'offer' | 'accept', random: () => number = Math.random) {
  return random() < (kind === 'offer' ? 0.1 : 0.5);
}
