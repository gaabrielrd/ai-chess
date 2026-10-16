import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openMemberStore } from './seed.mjs';
import { MODELS, configurationKey, catalog } from '../functions/src/models.mjs';

export function validatedModelsRecord(at = new Date().toISOString()) {
  return {
    version: 1,
    confirmedAt: at,
    source: 'owner-confirmation',
    validations: Object.fromEntries(
      MODELS.flatMap(({ model, levels }) =>
        levels.map((thinking) => {
          const config = { model, thinking };
          return [configurationKey(config), { ...config, version: 1, validatedAt: at }];
        }),
      ),
    ),
  };
}
export async function seedModels(
  args,
  { env = process.env, connect = openMemberStore, log = console.log, error = console.error } = {},
) {
  if (args.length === 1 && args[0] === '--help') {
    log('Uso: npm run seed:models -- --confirmed-by-owner');
    log(
      'Registra em settings/ai-models os 13 pares já testados e confirmados pelo proprietário. Não chama Gemini.',
    );
    return 0;
  }
  if (args.length !== 1 || args[0] !== '--confirmed-by-owner') {
    error('Use --confirmed-by-owner somente após confirmação dos testes pelo proprietário.');
    return 1;
  }
  try {
    const store = await connect(env);
    try {
      await store.publishModels(validatedModelsRecord());
      const saved = await store.readModels();
      if (
        saved?.version !== 1 ||
        catalog(saved.validations).filter((item) => item.validatedAt).length !== 13
      )
        throw new Error('Registro não confirmado.');
      log(`Catálogo confirmado: 13 combinações · ${store.target} · settings/ai-models`);
    } finally {
      await store.close();
    }
    return 0;
  } catch {
    error(
      'Não foi possível registrar o catálogo. Confira ADC e a permissão na database ai-chess. Nenhuma confirmação foi anunciada.',
    );
    return 1;
  }
}
if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url))
  process.exitCode = await seedModels(process.argv.slice(2));
