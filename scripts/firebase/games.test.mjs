import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { firestoreGameStore } from '../../functions/src/gameStore.mjs';
import { createGameService } from '../../functions/src/games.mjs';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
const app = initializeApp({ projectId: 'demo-ai-chess' }, 'games-test');
const db = getFirestore(app, 'ai-chess');
const actor = { uid: 'games-alice', email: 'games-alice@example.com' };
const other = { uid: 'games-bob', email: 'games-bob@example.com' };
const store = firestoreGameStore(db);
let caller = actor;
let generate = async ({ schema }) =>
  JSON.stringify({
    move: schema.properties.move.enum[0],
    offerDraw: false,
    explanation: 'Centro.',
  });
const run = createGameService({
  store,
  authorize: async () => caller,
  generate: (value) => generate(value),
});
const call = (action, id, extra = {}) => run({ data: { action, id, ...extra } });
before(async () => {
  for (const member of [actor, other])
    await db.collection('members').doc(member.email).set({ approved: true });
});
after(async () => {
  await db.terminate();
  await deleteApp(app);
});

test('transações reais isolam proprietário e negam membro revogado, inclusive após gerar', async () => {
  const id = randomUUID();
  await call('create', id, { color: 'w' });
  caller = other;
  await assert.rejects(call('resign', id, { revision: 0, commandId: randomUUID() }), {
    code: 'permission-denied',
  });
  caller = actor;
  await db.collection('members').doc(actor.email).update({ approved: false });
  await assert.rejects(
    call('move', id, { revision: 0, commandId: randomUUID(), move: { from: 'e2', to: 'e4' } }),
    { code: 'permission-denied' },
  );
  await db.collection('members').doc(actor.email).update({ approved: true });
  await call('move', id, { revision: 0, commandId: randomUUID(), move: { from: 'e2', to: 'e4' } });
  generate = async () => {
    await db.collection('members').doc(actor.email).update({ approved: false });
    return JSON.stringify({ move: 'e7e5', offerDraw: false, explanation: 'Centro.' });
  };
  await assert.rejects(call('advance', id, { revision: 1 }), { code: 'permission-denied' });
  assert.equal((await db.collection('games').doc(id).get()).data().moves.length, 1);
  await db.collection('members').doc(actor.email).update({ approved: true });
});

test('concorrência real não duplica criações, movimentos humanos nem chamadas do modelo', async () => {
  const id = randomUUID();
  await Promise.all([call('create', id, { color: 'w' }), call('create', id, { color: 'w' })]);
  const command = { revision: 0, commandId: randomUUID(), move: { from: 'e2', to: 'e4' } };
  await Promise.all([call('move', id, command), call('move', id, command)]);
  assert.equal((await db.collection('games').doc(id).get()).data().moves.length, 1);
  let release, started;
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  let calls = 0;
  generate = () => {
    calls++;
    started();
    return new Promise((resolve) => {
      release = resolve;
    });
  };
  const first = call('advance', id, { revision: 1 });
  await ready;
  const second = await call('advance', id, { revision: 1 });
  assert.equal(second.busy, true);
  release(JSON.stringify({ move: 'e7e5', offerDraw: false, explanation: 'Centro.' }));
  await first;
  const game = (await db.collection('games').doc(id).get()).data();
  assert.equal(game.moves.length, 2);
  assert.equal(game.revision, 2);
  assert.equal(calls, 1);
  const resign = { revision: 2, commandId: randomUUID() };
  await call('resign', id, resign);
  await call('resign', id, resign);
  assert.equal((await db.collection('games').doc(id).get()).data().status, 'finished');
  await call('delete', id, { revision: 3, commandId: randomUUID() });
  assert.equal((await db.collection('games').doc(id).get()).exists, false);
});
