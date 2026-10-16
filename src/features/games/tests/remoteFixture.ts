import type { RemoteGame } from '../model/remoteGame';
export function remoteFixture(values: Partial<RemoteGame> = {}): RemoteGame {
  return {
    clock: null,
    version: 1,
    id: 'remote-012345678901234567890',
    ownerUid: 'alice',
    human: 'w',
    revision: 0,
    settingsRevision: 0,
    createdAt: '2026-10-16T00:00:00Z',
    updatedAt: '2026-10-16T00:00:00Z',
    lastMoveAt: '2026-10-16T00:00:00Z',
    status: 'active',
    model: 'gemini-3.5-flash-lite',
    thinking: 'default',
    moves: [],
    outcome: null,
    drawOffer: null,
    computerOfferedAt: null,
    ai: { phase: 'idle', attempts: 0 },
    message: 'Partida criada.',
    ...values,
  };
}
