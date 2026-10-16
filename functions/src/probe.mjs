import { Chess } from 'chess.js';
import { HttpsError } from 'firebase-functions/v2/https';

import { configuration } from './models.mjs';
export { WEB_APP_ID } from './access.mjs';
import { authorizeMember, accessDenied as denied } from './access.mjs';

export function parseOpening(text, config = configuration()) {
  if (typeof text !== 'string' || text.length > 8192) throw new Error('Resposta inválida.');
  const value = JSON.parse(text);
  if (
    !value ||
    Array.isArray(value) ||
    typeof value !== 'object' ||
    Object.keys(value).sort().join(',') !== 'explanation,move' ||
    typeof value.move !== 'string' ||
    !/^[a-h][1-8][a-h][1-8]$/.test(value.move) ||
    typeof value.explanation !== 'string' ||
    !value.explanation.trim() ||
    value.explanation.trim().length > 400
  )
    throw new Error('Resposta inválida.');
  const chess = new Chess();
  const move = chess.move({ from: value.move.slice(0, 2), to: value.move.slice(2, 4) });
  return {
    move: { from: move.from, to: move.to },
    san: move.san,
    explanation: value.explanation.trim(),
    ...config,
  };
}

export function openingPrompt() {
  const chess = new Chess();
  return {
    prompt: `Escolha uma jogada de abertura para as brancas na posição inicial de xadrez.\nFEN: ${chess.fen()}\nResponda somente JSON com move (UCI, por exemplo e2e4) e explanation (explicação curta em português, até 400 caracteres). Não inclua raciocínio interno.`,
    legal: chess.moves({ verbose: true }).map((move) => `${move.from}${move.to}`),
  };
}

// Dependencies are injected so denial paths can prove that no model call occurs.
export function createProbe({ getUser, isApproved, generate, models }) {
  return async (request) => {
    const actor = await authorizeMember(request, { getUser, isApproved });
    const data = request.data;
    if (
      !data ||
      typeof data !== 'object' ||
      Array.isArray(data) ||
      Object.keys(data).some((key) => !['action', 'model', 'thinking'].includes(key)) ||
      (data.action !== undefined && !['catalog', 'test'].includes(data.action))
    ) {
      throw new HttpsError(
        'invalid-argument',
        'O teste aceita apenas modelo e raciocínio do catálogo.',
      );
    }
    if (data.action === 'catalog') {
      if (Object.keys(data).length !== 1 || !models)
        throw new HttpsError('invalid-argument', 'Consulta inválida.');
      return { configurations: await models.list(actor) };
    }
    const config = configuration(data.model, data.thinking);
    let result;
    try {
      const text = await generate({ ...openingPrompt(), ...config });
      result = parseOpening(text, config);
    } catch (error) {
      if (error?.status === 404 || error?.status === 403) {
        throw new HttpsError(
          'failed-precondition',
          'Modelo indisponível ou sem acesso no projeto. Nenhum outro modelo foi usado.',
        );
      }
      if (error?.status === 400 || error?.status === 401)
        throw new HttpsError(
          'failed-precondition',
          'Configuração recusada pelo provedor. Esta combinação não foi liberada.',
        );
      if (error?.status === 429)
        throw new HttpsError(
          'resource-exhausted',
          'Limite do modelo atingido. Tente novamente mais tarde.',
        );
      throw new HttpsError(
        'unavailable',
        'Não foi possível obter uma jogada válida. Tente novamente.',
      );
    }
    // Revocation while the model is running must not release its response.
    const current = await authorizeMember(request, { getUser, isApproved });
    if (current.email !== actor.email) throw denied();
    if (models) await models.save(current, config);
    return result;
  };
}
