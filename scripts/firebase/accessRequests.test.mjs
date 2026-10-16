import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  createAccessRequestService,
  firestoreAccessRequestStore,
} from '../../functions/src/accessRequests.mjs';
import { WEB_APP_ID } from '../../functions/src/access.mjs';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
const app = initializeApp({ projectId: 'demo-ai-chess' }, 'access-requests-test');
const db = getFirestore(app, 'ai-chess');
after(async () => {
  await db.terminate();
  await deleteApp(app);
});
function setup() {
  const admin = `admin-${randomUUID()}`,
    uid = `user-${randomUUID()}`;
  const email = `${uid}@example.com`,
    adminEmail = `${admin}@example.com`;
  const store = firestoreAccessRequestStore(db);
  const run = createAccessRequestService({
    store,
    getUser: async (uid) => ({
      email: `${uid}@example.com`,
      emailVerified: true,
      disabled: false,
      providerData: [{ providerId: 'google.com' }],
    }),
  });
  const call = (uid, action, data = {}) =>
    run({
      auth: { uid, token: { firebase: { sign_in_provider: 'google.com' } } },
      app: { appId: WEB_APP_ID },
      data: { action, ...data },
    });
  return { admin, uid, email, adminEmail, call, store };
}
test('transações reais impedem duplicação e decisões opostas, preservando campos', async () => {
  const { admin, uid, email, adminEmail, call } = setup();
  await db.doc(`members/${adminEmail}`).set({ role: 'admin', approved: false });
  const results = await Promise.all([call(uid, 'request'), call(uid, 'request')]);
  assert.deepEqual(results[0], results[1]);
  await db.doc(`members/${email}`).set({ role: 'member', name: 'Preservado', approved: false });
  const decisions = await Promise.allSettled(
    ['approved', 'rejected'].map((decision) => call(admin, 'decide', { email, decision })),
  );
  assert.equal(decisions.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(decisions.find((item) => item.status === 'rejected').reason.code, 'aborted');
  const entry = (await db.doc(`accessRequests/${email}`).get()).data();
  const member = (await db.doc(`members/${email}`).get()).data();
  assert.equal(member.name, 'Preservado');
  assert.equal(member.role, 'member');
  assert.equal(member.approved, entry.status === 'approved');
  assert.equal(entry.reviewedByUid, admin);
  assert.deepEqual((await call(admin, 'decide', { email, decision: entry.status })).request, entry);
  assert.deepEqual((await call(uid, 'request')).request, entry);
});
test('aprovação é atômica e revogação administrativa bloqueia lista e escrita', async () => {
  const { admin, uid, email, adminEmail, call } = setup();
  await db.doc(`members/${adminEmail}`).set({ role: 'admin' });
  await call(uid, 'request');
  await db.doc(`members/${email}`).set({ role: 'admin', name: 'Preservado' });
  await call(admin, 'decide', { email, decision: 'approved' });
  assert.deepEqual((await db.doc(`members/${email}`).get()).data(), {
    approved: true,
    role: 'admin',
    name: 'Preservado',
  });
  await db.doc(`members/${adminEmail}`).update({ role: 'member' });
  await assert.rejects(call(admin, 'list', { status: 'pending' }), { code: 'permission-denied' });
  await assert.rejects(call(admin, 'decide', { email, decision: 'approved' }), {
    code: 'permission-denied',
  });
});
test('revogação após identidade é revalidada pela transação', async () => {
  const { admin, uid, email, adminEmail, call, store } = setup();
  const ref = db.doc(`members/${adminEmail}`);
  await ref.set({ role: 'admin' });
  await call(uid, 'request');
  const run = createAccessRequestService({
    store,
    getUser: async () => {
      await ref.update({ role: 'member' });
      return {
        email: adminEmail,
        emailVerified: true,
        providerData: [{ providerId: 'google.com' }],
      };
    },
  });
  await assert.rejects(
    run({
      auth: { uid: admin, token: { firebase: { sign_in_provider: 'google.com' } } },
      app: { appId: WEB_APP_ID },
      data: { action: 'decide', email, decision: 'approved' },
    }),
    { code: 'permission-denied' },
  );
  assert.equal((await db.doc(`accessRequests/${email}`).get()).data().status, 'pending');
  assert.equal((await db.doc(`members/${email}`).get()).exists, false);
});
test('consulta real pagina datas iguais sem perder pedidos e filtra situação', async () => {
  const { admin, adminEmail, call } = setup();
  await db.doc(`members/${adminEmail}`).set({ role: 'admin' });
  const prefix = `page-${randomUUID()}`,
    createdAt = '2999-01-01T00:00:00.000Z';
  const batch = db.batch();
  for (let i = 0; i < 23; i++) {
    const email = `${prefix}-${String(i).padStart(2, '0')}@example.com`;
    batch.set(db.doc(`accessRequests/${email}`), {
      uid: email,
      email,
      status: 'pending',
      createdAt,
    });
  }
  await batch.commit();
  const first = await call(admin, 'list', { status: 'pending' });
  assert.equal(first.items.length, 20);
  assert.ok(first.nextCursor);
  const second = await call(admin, 'list', { status: 'pending', cursor: first.nextCursor });
  const ours = [...first.items, ...second.items].filter((item) => item.email.startsWith(prefix));
  assert.equal(ours.length, 23);
  assert.equal(new Set(ours.map((item) => item.email)).size, 23);
});
