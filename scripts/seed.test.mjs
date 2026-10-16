import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { parseSeedArgs, seed } from './seed.mjs';

test('seed normaliza e-mail e aceita aliases com +', () => {
  assert.equal(
    parseSeedArgs(['--approve-email', ' Alice+Chess@Example.COM ']),
    'alice+chess@example.com',
  );
});

test('seed rejeita argumentos ausentes, duplicados e desconhecidos', () => {
  for (const args of [
    [],
    ['--approve-email'],
    ['--delete-all'],
    ['--approve-email', 'alice@example.com', '--approve-email', 'bob@example.com'],
    ['--approve-email', 'alice@example.com', '--project', 'other'],
  ]) {
    assert.throws(() => parseSeedArgs(args));
  }
});

test('seed rejeita e-mails inválidos e caminhos de documentos', () => {
  for (const email of [
    '',
    'alice',
    'a@@example.com',
    'a b@example.com',
    'alice/path@example.com',
    '.alice@example.com',
    'a..b@example.com',
    'a@-example.com',
    'a@example',
    'a@exam_ple.com',
    `${'a'.repeat(65)}@example.com`,
  ]) {
    assert.throws(() => parseSeedArgs(['--approve-email', email]));
  }
});

test('seed aprova o e-mail normalizado e só confirma após a escrita', async () => {
  const events = [];
  const code = await seed(['--approve-email', 'ALICE@example.com'], {
    env: {},
    connect: async () => ({
      target: 'timekeeper-d9a0a / ai-chess',
      approve: async (email) => events.push(email),
      close: async () => events.push('close'),
    }),
    log: (message) => events.push(message),
  });
  assert.equal(code, 0);
  assert.deepEqual(events, [
    'alice@example.com',
    'close',
    'Aprovado: alice@example.com · timekeeper-d9a0a / ai-chess',
  ]);
});

test('seed não conecta com argumentos inválidos ou endereço de emulador externo', async () => {
  for (const [args, env] of [
    [[], {}],
    [['--approve-email', 'alice@example.com'], { FIRESTORE_EMULATOR_HOST: 'example.com:8085' }],
  ]) {
    let connected = false;
    const code = await seed(args, {
      env,
      connect: () => {
        connected = true;
      },
      error: () => {},
    });
    assert.equal(code, 1);
    assert.equal(connected, false);
  }
});

test('seed retorna erro sem expor credenciais nem confirmar aprovação após falha', async () => {
  const logs = [];
  let closed = false;
  const code = await seed(['--approve-email', 'alice@example.com'], {
    env: {},
    connect: async () => ({
      approve: () => {
        throw new Error('token-super-secreto');
      },
      close: async () => {
        closed = true;
      },
    }),
    log: (message) => logs.push(message),
    error: (message) => logs.push(message),
  });
  assert.equal(code, 1);
  assert.equal(closed, true);
  assert.doesNotMatch(logs.join('\n'), /token-super-secreto|Aprovado:/);
  assert.match(logs.join('\n'), /application-default login/);
});

test('seed --help executa sem credenciais e não escreve', () => {
  const result = spawnSync(process.execPath, ['scripts/seed.mjs', '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /npm run seed -- --approve-email/);
});
