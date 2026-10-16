import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedModels, validatedModelsRecord } from './seed-models.mjs';
import { catalog } from '../functions/src/models.mjs';

test('catálogo confirmado pelo proprietário contém exatamente os 13 pares documentados', () => {
  const record = validatedModelsRecord('2026-10-16T00:00:00Z');
  assert.equal(record.source, 'owner-confirmation');
  assert.equal(catalog(record.validations).filter((item) => item.validatedAt).length, 13);
});
test('seed de modelos exige declaração explícita e ajuda não conecta', async () => {
  let calls = 0;
  const options = {
    connect: async () => {
      calls++;
    },
    log: () => {},
    error: () => {},
  };
  for (const args of [[], ['--all'], ['--confirmed-by-owner', '--project', 'other']])
    assert.equal(await seedModels(args, options), 1);
  assert.equal(await seedModels(['--help'], options), 0);
  assert.equal(calls, 0);
});
test('seed confirma somente após leitura persistida e fecha conexão em falhas', async () => {
  for (const valid of [true, false]) {
    let saved,
      closed = false;
    const logs = [];
    const result = await seedModels(['--confirmed-by-owner'], {
      env: {},
      connect: async () => ({
        target: 'demo-ai-chess / ai-chess',
        publishModels: async (value) => {
          saved = value;
        },
        readModels: async () => (valid ? saved : {}),
        close: async () => {
          closed = true;
        },
      }),
      log: (value) => logs.push(value),
      error: () => {},
    });
    assert.equal(result, valid ? 0 : 1);
    assert.equal(closed, true);
    assert.equal(logs.length, valid ? 1 : 0);
  }
});
