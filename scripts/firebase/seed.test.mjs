import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { test } from 'node:test';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8085');
const execute = promisify(execFile);
const url =
  'http://127.0.0.1:8085/v1/projects/demo-ai-chess/databases/ai-chess/documents/members/seed-test@example.com';

test('seed CLI cria e aprova membro de forma idempotente preservando outros campos', async () => {
  const run = () =>
    execute(process.execPath, ['scripts/seed.mjs', '--approve-email', 'Seed-Test@Example.COM'], {
      env: process.env,
      timeout: 20000,
    });
  const first = await run();
  assert.match(
    first.stdout,
    /Aprovado: seed-test@example.com · EMULADOR · demo-ai-chess \/ ai-chess/,
  );
  let response = await fetch(url, { headers: { Authorization: 'Bearer owner' } });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).fields, { approved: { booleanValue: true } });

  response = await fetch(url, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        approved: { booleanValue: false },
        label: { stringValue: 'preservar' },
      },
    }),
  });
  assert.equal(response.status, 200);
  await run();
  await run();
  response = await fetch(url, { headers: { Authorization: 'Bearer owner' } });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).fields, {
    approved: { booleanValue: true },
    label: { stringValue: 'preservar' },
  });
});
