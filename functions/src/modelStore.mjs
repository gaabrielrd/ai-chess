import { accessDenied } from './access.mjs';
import { catalog, configurationKey, requireValidated } from './models.mjs';

export function firestoreModelStore(db) {
  const member = (actor) => db.collection('members').doc(actor.email);
  async function receipts(actor) {
    const [memberDocument, settingsDocument] = await Promise.all([
      member(actor).get(),
      db.collection('settings').doc('ai-models').get(),
    ]);
    const data = memberDocument.data();
    if (data?.approved !== true) throw accessDenied();
    const settings = settingsDocument.data();
    const shared =
      settings?.version === 1 &&
      settings.validations &&
      typeof settings.validations === 'object' &&
      !Array.isArray(settings.validations)
        ? settings.validations
        : {};
    const validated = Object.fromEntries(
      catalog(shared)
        .filter((item) => item.validatedAt)
        .map((item) => [configurationKey(item), { ...item, version: 1 }]),
    );
    return { ...data.aiValidations, ...validated };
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
