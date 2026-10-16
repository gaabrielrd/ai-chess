import { Chess } from 'chess.js';
import { HttpsError } from 'firebase-functions/v2/https';

export const PROBE_MODEL = 'gemini-3.5-flash-lite';
export const WEB_APP_ID = '1:190447151292:web:8d4148f58b12619af688b9';

function denied() {
  return new HttpsError('permission-denied', 'Acesso não autorizado.');
}

export function parseOpening(text) {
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
    model: PROBE_MODEL,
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
export function createProbe({ getUser, isApproved, generate }) {
  return async (request) => {
    if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Entre com Google.');
    if (request.auth.token?.firebase?.sign_in_provider !== 'google.com') throw denied();
    if (request.app?.appId !== WEB_APP_ID) throw denied();
    const data = request.data;
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length) {
      throw new HttpsError('invalid-argument', 'O teste não recebe posição, prompt ou modelo.');
    }
    const user = await getUser(request.auth.uid);
    if (
      user.disabled ||
      !user.emailVerified ||
      !user.email ||
      !user.providerData?.some((provider) => provider.providerId === 'google.com')
    )
      throw denied();
    const email = user.email.toLowerCase();
    if (!(await isApproved(email))) throw denied();
    let result;
    try {
      const text = await generate(openingPrompt());
      result = parseOpening(text);
    } catch (error) {
      if (error?.status === 404 || error?.status === 403) {
        throw new HttpsError(
          'failed-precondition',
          'Modelo indisponível ou sem acesso no projeto. Nenhum outro modelo foi usado.',
        );
      }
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
    const current = await getUser(request.auth.uid);
    if (
      current.disabled ||
      !current.emailVerified ||
      current.email?.toLowerCase() !== email ||
      !(await isApproved(email))
    )
      throw denied();
    return result;
  };
}
