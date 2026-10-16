import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { firestoreModelStore } from '../../functions/src/modelStore.mjs';
import { createProbe, WEB_APP_ID } from '../../functions/src/probe.mjs';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
const app = initializeApp({ projectId: 'demo-ai-chess' }, 'models-test');
const db = getFirestore(app, 'ai-chess');
const models = firestoreModelStore(db);
after(async () => {
  await db.terminate();
  await deleteApp(app);
});

test('validações são privadas por membro, atômicas e preservam seus outros campos', async () => {
  const actor = { uid: randomUUID(), email: `models-${randomUUID()}@example.com` };
  const other = { uid: randomUUID(), email: `models-${randomUUID()}@example.com` };
  await db.collection('members').doc(actor.email).set({ approved: true, name: 'Preservado' });
  await db.collection('members').doc(other.email).set({ approved: true });
  const first = { model: 'gemini-3.8-flash', thinking: 'low' },
    second = { model: 'gemini-4-argon', thinking: 'high' };
  await assert.rejects(models.require(actor, first), { code: 'failed-precondition' });
  await Promise.all([models.save(actor, first), models.save(actor, second)]);
  await models.require(actor, first);
  await models.require(actor, second);
  assert.equal((await models.list(actor)).filter((item) => item.validatedAt).length, 2);
  await assert.rejects(models.require(other, first), { code: 'failed-precondition' });
  assert.equal((await db.collection('members').doc(actor.email).get()).data().name, 'Preservado');
  await db.collection('members').doc(actor.email).update({ approved: false });
  for (const operation of [
    () => models.list(actor),
    () => models.require(actor, first),
    () => models.save(actor, first),
  ])
    await assert.rejects(operation(), { code: 'permission-denied' });
});

test('revogação durante teste impede liberar combinação mesmo após abertura legal', async () => {
  const uid = randomUUID(),
    email = `models-${randomUUID()}@example.com`;
  const ref = db.collection('members').doc(email);
  await ref.set({ approved: true });
  const run = createProbe({
    models,
    getUser: async () => ({
      email,
      emailVerified: true,
      disabled: false,
      providerData: [{ providerId: 'google.com' }],
    }),
    isApproved: async () => (await ref.get()).data()?.approved === true,
    generate: async () => {
      await ref.update({ approved: false });
      return JSON.stringify({ move: 'e2e4', explanation: 'Centro.' });
    },
  });
  await assert.rejects(
    run({
      auth: { uid, token: { firebase: { sign_in_provider: 'google.com' } } },
      app: { appId: WEB_APP_ID },
      data: { model: 'gemini-4-argon', thinking: 'high' },
    }),
    { code: 'permission-denied' },
  );
  assert.equal((await ref.get()).data().aiValidations, undefined);
});

test('catálogo do projeto libera pares confirmados para membros aprovados e preserva autorização', async () => {
  const { validatedModelsRecord } = await import('../seed-models.mjs');
  const actor = { uid: randomUUID(), email: `global-models-${randomUUID()}@example.com` };
  await db.collection('members').doc(actor.email).set({ approved: true });
  const ref = db.collection('settings').doc('ai-models');
  const previous = await ref.get();
  try {
    await ref.set(validatedModelsRecord());
    assert.equal((await models.list(actor)).filter((item) => item.available).length, 13);
    for (const invalid of [
      { version: 1, validations: null },
      { version: 2, validations: validatedModelsRecord().validations },
    ]) {
      await ref.set(invalid);
      assert.equal((await models.list(actor)).filter((item) => item.available).length, 1);
    }
    await ref.set(validatedModelsRecord());
    await models.require(actor, { model: 'gemini-4-argon', thinking: 'high' });
    await db.collection('members').doc(actor.email).update({ approved: false });
    await assert.rejects(models.list(actor), { code: 'permission-denied' });
    await assert.rejects(models.require(actor, { model: 'gemini-4-argon', thinking: 'high' }), {
      code: 'permission-denied',
    });
  } finally {
    if (previous.exists) await ref.set(previous.data());
    else await ref.delete();
  }
});
