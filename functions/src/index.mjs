import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { createProbe } from './probe.mjs';
import { authorizeMember } from './access.mjs';
import { createGameService } from './games.mjs';
import { firestoreGameStore } from './gameStore.mjs';
import { firestoreModelStore } from './modelStore.mjs';
import { geminiGenerate } from './gemini.mjs';

import { createAccessRequestService, firestoreAccessRequestStore } from './accessRequests.mjs';

const geminiKey = defineSecret('AI_CHESS_GEMINI_API_KEY');

export const aiChessGame = onCall(
  {
    region: 'us-central1',
    enforceAppCheck: true,
    secrets: [geminiKey],
    timeoutSeconds: 240,
    maxInstances: 3,
    concurrency: 8,
  },
  async (request) => {
    const app =
      getApps().find((candidate) => candidate.name === 'ai-chess-backend') ??
      initializeApp({ projectId: 'timekeeper-d9a0a' }, 'ai-chess-backend');
    const db = getFirestore(app, 'ai-chess');
    const access = {
      getUser: (uid) => getAuth(app).getUser(uid),
      isApproved: async (email) =>
        (await db.collection('members').doc(email).get()).data()?.approved === true,
    };
    return createGameService({
      store: firestoreGameStore(db),
      checkConfiguration: (actor, config) => firestoreModelStore(db).require(actor, config),
      authorize: (value) => authorizeMember(value, access),
      generate: (value) => geminiGenerate(geminiKey.value(), value),
    })(request);
  },
);

export const aiChessProbe = onCall(
  {
    region: 'us-central1',
    enforceAppCheck: true,
    secrets: [geminiKey],
    timeoutSeconds: 90,
    maxInstances: 2,
    concurrency: 4,
  },
  async (request) => {
    const app =
      getApps().find((candidate) => candidate.name === 'ai-chess-backend') ??
      initializeApp({ projectId: 'timekeeper-d9a0a' }, 'ai-chess-backend');
    const db = getFirestore(app, 'ai-chess');
    const auth = getAuth(app);
    return createProbe({
      models: firestoreModelStore(db),
      getUser: (uid) => auth.getUser(uid),
      isApproved: async (email) =>
        (await db.collection('members').doc(email).get()).data()?.approved === true,
      generate: ({ prompt, legal, model, thinking }) =>
        geminiGenerate(geminiKey.value(), {
          prompt,
          model,
          thinking,
          schema: {
            type: 'object',
            properties: {
              move: { type: 'string', enum: legal },
              explanation: { type: 'string' },
            },
            required: ['move', 'explanation'],
            additionalProperties: false,
          },
        }),
    })(request);
  },
);

export const aiChessAccess = onCall(
  { region: 'us-central1', enforceAppCheck: true, maxInstances: 3, concurrency: 8 },
  async (request) => {
    const app =
      getApps().find((candidate) => candidate.name === 'ai-chess-backend') ??
      initializeApp({ projectId: 'timekeeper-d9a0a' }, 'ai-chess-backend');
    return createAccessRequestService({
      getUser: (uid) => getAuth(app).getUser(uid),
      store: firestoreAccessRequestStore(getFirestore(app, 'ai-chess')),
    })(request);
  },
);
