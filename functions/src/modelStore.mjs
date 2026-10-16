import { accessDenied } from './access.mjs';
import { catalog, configurationKey, requireValidated } from './models.mjs';

export function firestoreModelStore(db) {
  const member = (actor) => db.collection('members').doc(actor.email);
  async function receipts(actor) {
    const data = (await member(actor).get()).data();
    if (data?.approved !== true) throw accessDenied();
    return data.aiValidations ?? {};
  }
  return {
    async list(actor) {
      return catalog(await receipts(actor));
    },
    async require(actor, config) {
      requireValidated(await receipts(actor), config);
    },
    save(actor, config) {
      return db.runTransaction(async (transaction) => {
        const ref = member(actor),
          data = (await transaction.get(ref)).data();
        if (data?.approved !== true) throw accessDenied();
        transaction.update(ref, {
          aiValidations: {
            ...data.aiValidations,
            [configurationKey(config)]: {
              ...config,
              version: 1,
              validatedAt: new Date().toISOString(),
            },
          },
        });
      });
    },
  };
}
