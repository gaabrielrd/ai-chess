import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccessRequestService } from '../src/accessRequests.mjs';
import { WEB_APP_ID, authorizeMember } from '../src/access.mjs';

const date = '2026-10-16T00:00:00.000Z';
const identity = (email) => ({
  email,
  emailVerified: true,
  disabled: false,
  providerData: [{ providerId: 'google.com' }],
});
const request = (action, data = {}, uid = 'alice') => ({
  auth: { uid, token: { firebase: { sign_in_provider: 'google.com' } } },
  app: { appId: WEB_APP_ID },
  data: { action, ...data },
});
function setup() {
  const members = new Map([['admin@example.com', { role: 'admin', approved: false }]]);
  const requests = new Map();
  let lock = Promise.resolve();
  const store = {
    transact(operation) {
      const result = lock.then(async () => {
        const nextMembers = structuredClone(members),
          nextRequests = structuredClone(requests);
        const value = await operation({
          member: async (email) => nextMembers.get(email),
          request: async (email) => nextRequests.get(email),
          list: async (status, cursor, limit) =>
            [...nextRequests.values()]
              .filter((entry) => entry.status === status)
              .sort(
                (a, b) => b.createdAt.localeCompare(a.createdAt) || a.email.localeCompare(b.email),
              )
              .filter(
                (entry) =>
                  !cursor ||
                  entry.createdAt < cursor.createdAt ||
                  (entry.createdAt === cursor.createdAt && entry.email > cursor.email),
              )
              .slice(0, limit),
          saveRequest: (email, value) => nextRequests.set(email, value),
          approve: (email) => nextMembers.set(email, { ...nextMembers.get(email), approved: true }),
        });
        members.clear();
        nextMembers.forEach((v, k) => members.set(k, v));
        requests.clear();
        nextRequests.forEach((v, k) => requests.set(k, v));
        return value;
      });
      lock = result.catch(() => {});
      return result;
    },
  };
  const getUser = async (uid) => identity(`${uid}@example.com`);
  return { members, requests, store, getUser, run: createAccessRequestService({ getUser, store }) };
}
test('pedido explícito é idempotente, privado e não aprova o usuário', async () => {
  const { run, requests, members } = setup();
  assert.deepEqual(await run(request('own')), { request: null });
  const [one, two] = await Promise.all([run(request('request')), run(request('request'))]);
  assert.deepEqual(one, two);
  assert.equal(requests.size, 1);
  assert.equal(one.request.status, 'pending');
  assert.equal(one.request.uid, 'alice');
  assert.equal(members.has('alice@example.com'), false);
  assert.deepEqual(await run(request('own')), one);
  for (const action of [
    request('list', { status: 'pending' }),
    request('decide', { email: 'alice@example.com', decision: 'approved' }),
  ])
    await assert.rejects(run(action), { code: 'permission-denied' });
});
test('administrador sem aprovação pode decidir; aprovação preserva campos e role', async () => {
  const { run, members } = setup();
  members.set('alice@example.com', { role: 'admin', name: 'Alice', approved: false });
  await run(request('request'));
  const decision = request('decide', { email: 'alice@example.com', decision: 'approved' }, 'admin');
  const approved = await run(decision);
  assert.equal(approved.request.reviewedByUid, 'admin');
  assert.ok(Number.isFinite(Date.parse(approved.request.reviewedAt)));
  assert.deepEqual(members.get('alice@example.com'), {
    role: 'admin',
    name: 'Alice',
    approved: true,
  });
  assert.deepEqual(await run(decision), approved);
  assert.deepEqual(await run(request('request')), approved);
  await assert.rejects(
    run(request('decide', { email: 'alice@example.com', decision: 'rejected' }, 'admin')),
    { code: 'aborted' },
  );
  await assert.rejects(
    authorizeMember(request('own', {}, 'admin'), {
      getUser: async () => identity('admin@example.com'),
      isApproved: async () => false,
    }),
    { code: 'permission-denied' },
  );
});
test('rejeição mantém bloqueio, não permite reenvio e decisões opostas concorrem', async () => {
  const { run, members } = setup();
  await run(request('request'));
  const decision = request('decide', { email: 'alice@example.com', decision: 'rejected' }, 'admin');
  const result = await run(decision);
  assert.equal(result.request.status, 'rejected');
  assert.equal(members.has('alice@example.com'), false);
  assert.deepEqual(await run(request('request')), result);
  assert.deepEqual(await run(decision), result);
  await run(request('request', {}, 'bob'));
  const results = await Promise.allSettled(
    ['approved', 'rejected'].map((decision) =>
      run(request('decide', { email: 'bob@example.com', decision }, 'admin')),
    ),
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.find((r) => r.status === 'rejected').reason.code, 'aborted');
});
test('conflitos externos, identidade diferente e pedidos inexistentes são recusados', async () => {
  const { run, members, requests } = setup();
  members.set('alice@example.com', { approved: true });
  assert.deepEqual(await run(request('request')), { request: null });
  await assert.rejects(
    run(request('decide', { email: 'alice@example.com', decision: 'approved' }, 'admin')),
    { code: 'not-found' },
  );
  requests.set('alice@example.com', {
    uid: 'alice',
    email: 'alice@example.com',
    status: 'pending',
    createdAt: date,
  });
  await assert.rejects(
    run(request('decide', { email: 'alice@example.com', decision: 'rejected' }, 'admin')),
    { code: 'aborted' },
  );
  requests.get('alice@example.com').uid = 'another-uid';
  await assert.rejects(run(request('request')), { code: 'permission-denied' });
  requests.get('alice@example.com').status = 'unknown';
  await assert.rejects(run(request('own')), { code: 'failed-precondition' });
});
test('paginação por situação com datas iguais não duplica nem perde entradas', async () => {
  const { run, requests, members } = setup();
  for (let i = 0; i < 43; i++) {
    const email = `user${String(i).padStart(2, '0')}@example.com`;
    requests.set(email, { uid: email, email, status: 'pending', createdAt: date });
  }
  let cursor = null;
  const emails = [];
  do {
    const page = await run(request('list', { status: 'pending', cursor }, 'admin'));
    emails.push(...page.items.map((item) => item.email));
    cursor = page.nextCursor;
  } while (cursor);
  assert.equal(emails.length, 43);
  assert.equal(new Set(emails).size, 43);
  assert.deepEqual((await run(request('list', { status: 'rejected' }, 'admin'))).items, []);
  members.set('admin@example.com', { role: 'member', approved: true });
  await assert.rejects(run(request('list', { status: 'pending' }, 'admin')), {
    code: 'permission-denied',
  });
  await assert.rejects(
    run(request('decide', { email: emails[0], decision: 'approved' }, 'admin')),
    { code: 'permission-denied' },
  );
});
test('identidade, App Check e argumentos não podem ser forjados', async () => {
  const { run, store } = setup();
  for (const value of [
    { ...request('request'), auth: null },
    { ...request('request'), app: null },
    { ...request('request'), app: { appId: 'wrong' } },
    {
      ...request('request'),
      auth: { uid: 'alice', token: { firebase: { sign_in_provider: 'password' } } },
    },
  ])
    await assert.rejects(run(value), (e) =>
      ['unauthenticated', 'permission-denied'].includes(e.code),
    );
  for (const user of [
    { ...identity('alice@example.com'), disabled: true },
    { ...identity('alice@example.com'), emailVerified: false },
    { ...identity('alice@example.com'), email: null },
    { ...identity('alice@example.com'), providerData: [] },
  ])
    await assert.rejects(
      createAccessRequestService({ store, getUser: async () => user })(request('request')),
      { code: 'permission-denied' },
    );
  for (const data of [
    null,
    [],
    {},
    { action: 'toString' },
    { action: { toString: 0 } },
    { action: 'request', role: 'admin' },
    { action: 'own', email: 'other@example.com' },
    { action: 'request', approved: true },
    { action: 'decide', email: '../bad', decision: 'approved' },
    { action: 'decide', email: 'alice@example.com', decision: 'pending' },
    { action: 'list', status: 'all' },
    { action: 'list', status: 'pending', cursor: [] },
    { action: 'list', status: 'pending', cursor: { email: 'a@example.com', createdAt: 'bad' } },
  ])
    await assert.rejects(run({ ...request('request'), data }), { code: 'invalid-argument' });
});
