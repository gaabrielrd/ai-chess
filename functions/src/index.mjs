import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { GoogleGenAI } from '@google/genai';
import { createProbe, PROBE_MODEL } from './probe.mjs';

const geminiKey = defineSecret('AI_CHESS_GEMINI_API_KEY');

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
      getUser: (uid) => auth.getUser(uid),
      isApproved: async (email) =>
        (await db.collection('members').doc(email).get()).data()?.approved === true,
      generate: async ({ prompt, legal }) => {
        const client = new GoogleGenAI({ apiKey: geminiKey.value() });
        const response = await client.models.generateContent({
          model: PROBE_MODEL,
          contents: prompt,
          config: {
            httpOptions: { timeout: 60000, retryOptions: { attempts: 1 } },
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: 'object',
              properties: {
                move: { type: 'string', enum: legal },
                explanation: { type: 'string' },
              },
              required: ['move', 'explanation'],
              additionalProperties: false,
            },
          },
        });
        return response.text;
      },
    })(request);
  },
);
