import { createClock, expireClock, transitionClock } from './timeControl.mjs';
import { HttpsError } from 'firebase-functions/v2/https';
import { randomUUID } from 'node:crypto';
import { appendMove, canClaim, gamePosition, invalid, aiRequest, parseTurn } from './gameRules.mjs';
import { configuration, requireValidated } from './models.mjs';

const LEASE_MS = 270000;
function finish(game, at) {
  return {
    ...game,
    clock: transitionClock(game.clock, false, !!game.outcome, Date.parse(at)),
    revision: game.revision + 1,
    updatedAt: at,
    status: game.outcome ? 'finished' : 'active',
    ...(game.outcome ? { ai: { phase: 'idle', attempts: 0 } } : {}),
  };
}
function validate(data) {
  const identifier = /^[a-zA-Z0-9_-]{20,64}$/;
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    typeof data.id !== 'string' ||
    !identifier.test(data.id)
  )
    throw new HttpsError('invalid-argument', 'Identificador inválido.');
  const fields = {
    create: ['action', 'id', 'color', 'model', 'thinking', 'timeControl'],
    reconcile: ['action', 'id', 'revision'],
    configure: ['action', 'id', 'revision', 'commandId', 'settingsRevision', 'model', 'thinking'],
    move: ['action', 'id', 'revision', 'commandId', 'move'],
    advance: ['action', 'id', 'revision'],
    resign: ['action', 'id', 'revision', 'commandId'],
    delete: ['action', 'id', 'revision', 'commandId'],
    offerDraw: ['action', 'id', 'revision', 'commandId'],
    answerDraw: ['action', 'id', 'revision', 'commandId', 'accept'],
    claim: ['action', 'id', 'revision', 'commandId', 'move'],
  }[data.action];
  if (!Array.isArray(fields) || Object.keys(data).some((key) => !fields.includes(key)))
    throw new HttpsError('invalid-argument', 'Comando inválido.');
  if (data.action === 'create' || data.action === 'configure')
    configuration(data.model, data.thinking);
  if (
    data.action === 'configure' &&
    (!Number.isSafeInteger(data.settingsRevision) || data.settingsRevision < 0)
  )
    throw new HttpsError('invalid-argument', 'Revisão de configuração inválida.');
  if (data.action === 'create') {
    try {
      createClock(data.timeControl);
    } catch {
      throw new HttpsError('invalid-argument', 'Controle de tempo inválido.');
    }
    if (!['w', 'b', 'random'].includes(data.color))
      throw new HttpsError('invalid-argument', 'Cor inválida.');
  } else {
    if (
      !Number.isSafeInteger(data.revision) ||
      data.revision < 0 ||
      (!['advance', 'reconcile'].includes(data.action) &&
        (typeof data.commandId !== 'string' || !identifier.test(data.commandId)))
    )
      throw new HttpsError('invalid-argument', 'Revisão ou comando inválido.');
    if (data.action === 'answerDraw' && typeof data.accept !== 'boolean')
      throw new HttpsError('invalid-argument', 'Resposta de empate inválida.');
  }
  if (
    data.move !== undefined &&
    (typeof data.move !== 'object' ||
      !data.move ||
      Array.isArray(data.move) ||
      !/^[a-h][1-8]$/.test(data.move.from) ||
      !/^[a-h][1-8]$/.test(data.move.to) ||
      (data.move.promotion !== undefined && !['q', 'r', 'b', 'n'].includes(data.move.promotion)) ||
      Object.keys(data.move).some((key) => !['from', 'to', 'promotion'].includes(key)))
  )
    throw new HttpsError('invalid-argument', 'Movimento inválido.');
  if (data.action === 'move' && !data.move)
    throw new HttpsError('invalid-argument', 'Informe o movimento.');
}
function requireGame(game) {
  if (!game) throw new HttpsError('not-found', 'Partida não encontrada.');
  if (game.version !== 1) throw invalid('Formato de partida incompatível.');
}
function requireRevision(game, revision) {
  if (game.revision !== revision)
    throw new HttpsError('aborted', 'A partida mudou em outra aba. Recarregue antes de continuar.');
}
function aiTurn(game) {
  return (
    !game.outcome &&
    (game.drawOffer === 'human' ||
      (!game.drawOffer && gamePosition(game).chess.turn() !== game.human))
  );
}

export function createGameService({
  store,
  authorize,
  generate,
  now = Date.now,
  uuid = randomUUID,
  random = Math.random,
  checkConfiguration = async (_actor, config) => {
    requireValidated({}, config);
  },
}) {
  return async (request) => {
    const actor = await authorize(request);
    const data = request.data;
    validate(data);
    const requested = ['create', 'configure'].includes(data.action)
      ? configuration(data.model, data.thinking)
      : null;
    if (requested) await checkConfiguration(actor, requested);
    const at = () => new Date(now()).toISOString();
    const expiredResult = (game) => {
      const expired = expireClock(game, now());
      return expired === game
        ? null
        : {
            write: finish(expired, at()),
            value: { id: game.id, expired: true, done: true },
          };
    };
    if (data.action === 'create')
      return store.transact(actor, data.id, (game) => {
        if (game) return expiredResult(game) ?? { value: { id: game.id } };
        const created = {
          clock: createClock(data.timeControl, now()),
          version: 1,
          id: data.id,
          ownerUid: actor.uid,
          human: data.color === 'random' ? (random() < 0.5 ? 'w' : 'b') : data.color,
          revision: 0,
          createdAt: at(),
          updatedAt: at(),
          lastMoveAt: at(),
          status: 'active',
          moves: [],
          outcome: null,
          drawOffer: null,
          computerOfferedAt: null,
          ai: { phase: 'idle', attempts: 0 },
          commands: [],
          ...requested,
          settingsRevision: 0,
          message: 'Partida criada. Movimentos são salvos no Firebase.',
        };
        return { write: created, value: { id: created.id } };
      });
    if (data.action !== 'advance')
      return store.transact(actor, data.id, (game) => {
        if (data.action === 'delete' && !game) return { value: { id: data.id } };
        requireGame(game);
        const expired = expiredResult(game);
        if (expired && data.action !== 'delete') return expired;
        if (data.action === 'reconcile') return { value: { id: game.id } };
        if (game.commands.includes(data.commandId)) return { value: { id: game.id } };
        if (data.action === 'configure') {
          if (game.outcome) throw invalid('A partida já terminou.');
          if ((game.settingsRevision ?? 0) !== data.settingsRevision)
            throw new HttpsError('aborted', 'A configuração mudou em outra aba.');
          return {
            write: {
              ...game,
              ...requested,
              settingsRevision: (game.settingsRevision ?? 0) + 1,
              updatedAt: at(),
              commands: [...game.commands.slice(-15), data.commandId],
            },
            value: { id: game.id },
          };
        }
        requireRevision(game, data.revision);
        if (data.action === 'delete') return { write: null, value: { id: game.id } };
        if (game.outcome) throw invalid('A partida já terminou.');
        const humanTurn = gamePosition(game).chess.turn() === game.human;
        let next = game;
        if (data.action === 'move') next = appendMove(game, data.move, 'human', at());
        if (data.action === 'resign')
          next = {
            ...game,
            drawOffer: null,
            outcome: { winner: game.human === 'w' ? 'b' : 'w', reason: 'Desistência' },
          };
        if (data.action === 'offerDraw') {
          if (!humanTurn || game.drawOffer)
            throw invalid('Ofereça empate na sua vez, sem outra proposta pendente.');
          next = {
            ...game,
            drawOffer: 'human',
            ai: { phase: 'idle', attempts: 0 },
            message: 'Aguardando resposta da IA ao empate.',
          };
        }
        if (data.action === 'answerDraw') {
          if (game.drawOffer !== 'computer') throw invalid('Não há proposta de empate da IA.');
          next = {
            ...game,
            drawOffer: null,
            outcome: data.accept ? { winner: null, reason: 'Empate acordado' } : null,
            ai: { phase: 'idle', attempts: 0 },
            message: data.accept ? 'Empate aceito.' : 'Empate recusado; a IA continua sua vez.',
          };
        }
        if (data.action === 'claim') {
          if (!humanTurn || game.drawOffer) throw invalid('Reivindique empate na sua vez.');
          let claim = false;
          try {
            claim = canClaim(game, data.move);
          } catch {
            /* Illegal declared move is not a claim. */
          }
          if (!claim) throw invalid('Não é possível reivindicar empate nesta posição.');
          next = { ...game, outcome: { winner: null, reason: 'Empate reivindicado' } };
        }
        next = finish({ ...next, commands: [...game.commands.slice(-15), data.commandId] }, at());
        return { write: next, value: { id: next.id } };
      });

    const token = uuid();
    const reserved = await store.transact(actor, data.id, (game) => {
      requireGame(game);
      const expired = expiredResult(game);
      if (expired) return expired;
      if (game.revision > data.revision) return { value: { done: true } };
      requireRevision(game, data.revision);
      if (!aiTurn(game)) return { value: { done: true } };
      if (game.ai.phase === 'thinking' && game.ai.leaseUntil > now())
        return { value: { busy: true } };
      const next = {
        ...game,
        ai: {
          phase: 'thinking',
          token,
          leaseUntil: now() + LEASE_MS,
          attempts: 0,
          ...configuration(game.model, game.thinking),
        },
      };
      return { write: next, value: { game: next } };
    });
    if (!reserved.game) return { id: data.id, busy: !!reserved.busy };
    const base = reserved.game;
    const commit = async (change) => {
      const currentActor = await authorize(request);
      if (currentActor.email !== actor.email)
        throw new HttpsError('permission-denied', 'Acesso não autorizado.');
      return store.transact(currentActor, data.id, (game) => {
        requireGame(game);
        const expired = expiredResult(game);
        if (expired) return expired;
        if (game.outcome?.reason === 'Tempo esgotado')
          return { value: { id: game.id, done: true } };
        if (
          game.revision !== base.revision ||
          game.ai.token !== token ||
          game.ai.leaseUntil <= now()
        )
          throw new HttpsError('aborted', 'Resposta antiga descartada. A partida já mudou.');
        const next = {
          ...change(game),
          model: game.model,
          thinking: game.thinking,
          settingsRevision: game.settingsRevision ?? 0,
          commands: game.commands,
        };
        return { write: next, value: { id: data.id } };
      });
    };
    let failure = 'Não foi possível obter uma jogada válida. Tente novamente.';
    for (let attempt = 1; attempt <= 3; attempt++) {
      const checked = await commit((game) => ({ ...game, ai: { ...game.ai, attempts: attempt } }));
      if (checked.done) return checked;
      try {
        const { chess } = gamePosition(base);
        const declared = chess.moves({ verbose: true }).find((move) => canClaim(base, move));
        if (!base.drawOffer && (canClaim(base) || declared))
          return await commit((game) =>
            finish(
              { ...game, outcome: { winner: null, reason: 'Empate reivindicado pela IA' } },
              at(),
            ),
          );
        const text = await generate(aiRequest(base));
        return await commit((game) =>
          finish(
            parseTurn({ ...game, ...configuration(base.model, base.thinking) }, text, at()),
            at(),
          ),
        );
      } catch (error) {
        if (error instanceof HttpsError && error.code !== 'failed-precondition') throw error;
        if (error?.status === 403 || error?.status === 404) {
          failure = 'Modelo indisponível ou sem acesso no projeto. Nenhum outro modelo foi usado.';
          break;
        }
        if (error?.status === 429) {
          failure = 'Limite do modelo atingido. Tente novamente mais tarde.';
          break;
        }
        if (error?.status === 400 || error?.status === 401) {
          failure = 'Configuração do modelo inválida. Verifique o backend.';
          break;
        }
      }
    }
    return commit((game) => ({
      ...game,
      ai: { phase: 'error', attempts: game.ai.attempts, error: failure },
      message: failure,
    }));
  };
}
