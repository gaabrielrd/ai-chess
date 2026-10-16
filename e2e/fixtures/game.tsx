import { legalMoves, play, type Ply } from '@/features/chess';
import { createClock, expireClock } from '@/features/games/model/timeControl';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { RemoteGamePage } from '@/features/games';
import { AiCatalogProvider, AI_MODELS } from '@/features/ai-player';
import type { RemoteGamesService } from '@/features/games/services/remoteGames';
import { remoteFixture } from '@/features/games/tests/remoteFixture';
import '@/styles/global.css';

const scenario = new URLSearchParams(location.search).get('scenario');
const at = '2026-10-16T00:00:00Z';
const opening = [
  { from: 'e2', to: 'e4', san: 'e4', source: 'human', at },
  {
    from: 'e7',
    to: 'e5',
    san: 'e5',
    source: 'ai',
    at,
    explanation:
      'Contesta o centro e abre linhas para o bispo. Esta justificativa pertence ao modelo que realizou o lance.',
    model: 'gemini-3.5-flash-lite',
    thinking: 'default',
  },
] as const;
let game = remoteFixture(
  scenario === 'thinking'
    ? { human: 'b', ai: { phase: 'thinking', attempts: 1, leaseUntil: Date.now() + 270000 } }
    : {
        revision: 2,
        moves: [...opening],
        ...(scenario === 'draw' ? { drawOffer: 'computer', computerOfferedAt: 2 } : {}),
      },
);
if (scenario === 'captures')
  game = {
    ...game,
    revision: 4,
    moves: [
      { ...opening[0] },
      { from: 'd7', to: 'd5', san: 'd5', source: 'ai', at },
      { from: 'e4', to: 'd5', san: 'exd5', source: 'human', at },
      { from: 'd8', to: 'd5', san: 'Qxd5', source: 'ai', at },
    ],
  };
if (new URLSearchParams(location.search).get('clock') === '1+0')
  game = { ...game, clock: createClock('1+0') };
let emit: (() => void) | undefined;
const service: RemoteGamesService = {
  read: () => Promise.resolve(game),
  watch: (_id, _uid, next) => {
    emit = () => next(game, true);
    queueMicrotask(emit);
    return () => {
      emit = undefined;
    };
  },
  command: async (command) => {
    if (command.action === 'reconcile') {
      const next = expireClock(game, Date.now());
      if (next !== game) game = { ...next, status: 'finished', revision: game.revision + 1 };
    }
    if (command.action === 'move') {
      const move = legalMoves(game).find(
        (candidate) =>
          candidate.from === command.move?.from &&
          candidate.to === command.move.to &&
          candidate.promotion === command.move.promotion,
      );
      if (!move) throw new Error('Movimento inválido na fixture.');
      const next = play(game, move);
      game = {
        ...game,
        revision: game.revision + 1,
        moves: [...game.moves, { ...next, source: 'human', at }],
        ai: { phase: 'idle', attempts: 0 },
      };
    }
    if (command.action === 'advance') return new Promise(() => {});
    if (command.action === 'configure')
      game = {
        ...game,
        model: command.model!,
        thinking: command.thinking!,
        settingsRevision: (game.settingsRevision ?? 0) + 1,
      };
    if (command.action === 'offerDraw')
      game = { ...game, revision: game.revision + 1, drawOffer: 'human' };
    if (command.action === 'answerDraw')
      game = {
        ...game,
        revision: game.revision + 1,
        drawOffer: null,
        ...(command.accept
          ? { outcome: { winner: null, reason: 'Empate acordado' }, status: 'finished' as const }
          : {}),
      };
    emit?.();
    return { id: game.id };
  },
};
window.addEventListener('game:opponent', (event) => {
  const move = play(game, (event as CustomEvent<Ply>).detail);
  game = {
    ...game,
    revision: game.revision + 1,
    moves: [...game.moves, { ...move, source: 'ai', at }],
    ai: { phase: 'idle', attempts: 0 },
  };
  emit?.();
});
window.addEventListener('game:respond', () => {
  game = {
    ...game,
    revision: game.revision + 1,
    ai: { phase: 'idle', attempts: 0 },
    moves: [
      {
        ...opening[0],
        source: 'ai',
        explanation: 'Controla o centro.',
        model: game.model,
        thinking: game.thinking,
      },
    ],
  };
  emit?.();
});
const capabilities = AI_MODELS.flatMap(({ model, levels }) =>
  levels.map((thinking) => ({ model, thinking, available: true, validatedAt: at })),
);
const load = () => Promise.resolve(capabilities);
createRoot(document.getElementById('root')!).render(
  <MemoryRouter>
    <header style={{ height: 48, padding: '12px 24px' }}>
      AI Chess · teste com serviço simulado
    </header>
    <main style={{ padding: '12px 24px' }}>
      <AiCatalogProvider load={load}>
        <RemoteGamePage id={game.id} ownerUid={game.ownerUid} service={service} />
      </AiCatalogProvider>
    </main>
  </MemoryRouter>,
);
