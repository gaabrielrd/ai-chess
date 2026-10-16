import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { before, test } from 'node:test';

// These unsigned identities and the owner bypass must never reach a real service.
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
const origin = 'http://127.0.0.1:8085';
const project = 'demo-ai-chess';
const databasePath = `/v1/projects/${project}/databases/ai-chess/documents`;
const alice = { sub: 'alice', email: 'Alice@Example.com', email_verified: true };
const bob = { sub: 'bob', email: 'bob@example.com', email_verified: true };

function token(identity) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
    iss: `https://securetoken.google.com/${project}`,
    aud: project,
    iat: now,
    exp: now + 3600,
    firebase: { sign_in_provider: 'google.com', identities: {} },
    ...identity,
  })}.`;
}

async function request(path, identity, method = 'GET', body) {
  const response = await fetch(`${origin}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(identity
        ? { Authorization: `Bearer ${identity === 'owner' ? 'owner' : token(identity)}` }
        : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function seed(path, fields) {
  const result = await request(`${databasePath}/${path}`, 'owner', 'PATCH', { fields });
  assert.equal(result.status, 200, JSON.stringify(result.data));
}

async function denied(path, identity, method, body) {
  const result = await request(path, identity, method, body);
  assert.equal(result.status, 403, JSON.stringify(result.data));
  assert.equal(result.data.error.status, 'PERMISSION_DENIED');
}

function gamesQuery(uid) {
  return {
    structuredQuery: {
      from: [{ collectionId: 'games' }],
      ...(uid
        ? {
            where: {
              fieldFilter: {
                field: { fieldPath: 'ownerUid' },
                op: 'EQUAL',
                value: { stringValue: uid },
              },
            },
          }
        : {}),
      orderBy: [{ field: { fieldPath: 'lastMoveAt' }, direction: 'DESCENDING' }],
    },
  };
}

before(async () => {
  await seed('members/alice@example.com', { approved: { booleanValue: true } });
  await seed('members/bob@example.com', { approved: { booleanValue: false } });
  await seed('members/malformed@example.com', { approved: { stringValue: 'true' } });
  for (const [id, owner, date] of [
    ['alice-old', 'alice', '2026-10-15T12:00:00Z'],
    ['alice-new', 'alice', '2026-10-16T12:00:00Z'],
    ['bob-game', 'bob', '2026-10-16T13:00:00Z'],
  ]) {
    await seed(`games/${id}`, {
      ownerUid: { stringValue: owner },
      lastMoveAt: { stringValue: date },
      status: { stringValue: 'active' },
    });
  }
});

test('deployment config targets only ai-chess and includes the games index', async () => {
  const config = JSON.parse(await readFile(new URL('../../firebase.json', import.meta.url)));
  assert.deepEqual(config.firestore, [
    {
      database: 'ai-chess',
      rules: 'firebase/firestore.rules',
      indexes: 'firebase/firestore.indexes.json',
    },
  ]);
  const indexes = JSON.parse(
    await readFile(new URL('../../firebase/firestore.indexes.json', import.meta.url)),
  );
  assert.deepEqual(indexes.indexes[0].fields, [
    { fieldPath: 'ownerUid', order: 'ASCENDING' },
    { fieldPath: 'lastMoveAt', order: 'DESCENDING' },
  ]);
});

test('verified users can read their own membership, including pending and missing records', async () => {
  assert.equal((await request(`${databasePath}/members/alice@example.com`, alice)).status, 200);
  assert.equal((await request(`${databasePath}/members/bob@example.com`, bob)).status, 200);
  assert.equal(
    (
      await request(`${databasePath}/members/missing@example.com`, {
        sub: 'missing',
        email: 'missing@example.com',
        email_verified: true,
      })
    ).status,
    404,
  );
});

test('anonymous, unverified and email-less identities cannot read membership', async () => {
  for (const identity of [null, { ...alice, email_verified: false }, { sub: 'alice' }]) {
    await denied(`${databasePath}/members/alice@example.com`, identity);
  }
});

test('members cannot inspect other memberships or list the directory', async () => {
  await denied(`${databasePath}/members/bob@example.com`, alice);
  await denied(`${databasePath}/members`, alice);
});

test('clients cannot create, update or delete membership or approve themselves', async () => {
  const fields = { approved: { booleanValue: true } };
  for (const identity of [alice, bob]) {
    const email = identity.email.toLowerCase();
    await denied(`${databasePath}/members/${email}`, identity, 'PATCH', { fields });
    await denied(`${databasePath}/members/${email}`, identity, 'DELETE');
  }
  await denied(
    `${databasePath}/members/new@example.com`,
    {
      sub: 'new',
      email: 'new@example.com',
      email_verified: true,
    },
    'PATCH',
    { fields },
  );
});

test('approved owner can read and query their games in last-move order', async () => {
  assert.equal((await request(`${databasePath}/games/alice-new`, alice)).status, 200);
  const result = await request(`${databasePath}:runQuery`, alice, 'POST', gamesQuery('alice'));
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.deepEqual(
    result.data.filter((row) => row.document).map((row) => row.document.name.split('/').at(-1)),
    ['alice-new', 'alice-old'],
  );
});

test('approved members cannot read another owner or query without an ownership filter', async () => {
  await denied(`${databasePath}/games/bob-game`, alice);
  await denied(`${databasePath}:runQuery`, alice, 'POST', gamesQuery());
  await denied(`${databasePath}:runQuery`, alice, 'POST', gamesQuery('bob'));
});

test('anonymous, pending, unverified, absent and malformed approvals cannot read games', async () => {
  for (const identity of [
    null,
    bob,
    { ...alice, email_verified: false },
    { ...alice, email: 'missing@example.com' },
    { ...alice, email: 'malformed@example.com' },
  ]) {
    await denied(`${databasePath}/games/bob-game`, identity);
    await denied(
      `${databasePath}:runQuery`,
      identity,
      'POST',
      gamesQuery(identity?.sub ?? 'alice'),
    );
  }
});

test('even approved owners cannot create, modify, reassign or delete games', async () => {
  await denied(`${databasePath}/games/new`, alice, 'PATCH', {
    fields: { ownerUid: { stringValue: 'alice' } },
  });
  await denied(`${databasePath}/games/alice-new`, alice, 'PATCH', {
    fields: { ownerUid: { stringValue: 'bob' } },
  });
  await denied(`${databasePath}/games/alice-new`, alice, 'DELETE');
});

test('unrelated paths, nested documents and other databases remain denied', async () => {
  for (const path of [
    `${databasePath}/settings/private`,
    `${databasePath}/games/alice-new/moves/1`,
    databasePath.replace('/ai-chess/', '/other-db/') + '/members/alice@example.com',
  ]) {
    await denied(path, alice);
  }
});

test('revoking approval blocks subsequent owner reads and queries', async () => {
  await seed('members/alice@example.com', { approved: { booleanValue: false } });
  try {
    await denied(`${databasePath}/games/alice-new`, alice);
    await denied(`${databasePath}:runQuery`, alice, 'POST', gamesQuery('alice'));
    assert.equal((await request(`${databasePath}/members/alice@example.com`, alice)).status, 200);
  } finally {
    await seed('members/alice@example.com', { approved: { booleanValue: true } });
  }
});

test('requests are private by email and UID; even admins cannot list or write directly', async () => {
  const email = 'requester@example.com';
  const identity = { sub: 'requester', email, email_verified: true };
  await seed(`accessRequests/${email}`, {
    uid: { stringValue: identity.sub },
    email: { stringValue: email },
    status: { stringValue: 'pending' },
  });
  await seed('members/request-admin@example.com', {
    role: { stringValue: 'admin' },
    approved: { booleanValue: true },
  });
  const admin = { sub: 'request-admin', email: 'request-admin@example.com', email_verified: true };
  const path = `${databasePath}/accessRequests/${email}`;
  assert.equal((await request(path, identity)).status, 200);
  for (const user of [
    null,
    bob,
    admin,
    { ...identity, sub: 'different-uid' },
    { ...identity, email_verified: false },
  ])
    await denied(path, user);
  for (const user of [identity, admin]) {
    await denied(`${databasePath}/accessRequests`, user);
    await denied(path, user, 'PATCH', { fields: { status: { stringValue: 'approved' } } });
    await denied(path, user, 'DELETE');
    await denied(`${databasePath}/members/${user.email}`, user, 'PATCH', {
      fields: { role: { stringValue: 'admin' } },
    });
  }
  const missing = {
    sub: 'request-missing',
    email: 'request-missing@example.com',
    email_verified: true,
  };
  assert.equal(
    (await request(`${databasePath}/accessRequests/${missing.email}`, missing)).status,
    404,
  );
  await denied(`${databasePath}/accessRequests/${missing.email}`, missing, 'PATCH', {
    fields: { uid: { stringValue: missing.sub } },
  });
});
