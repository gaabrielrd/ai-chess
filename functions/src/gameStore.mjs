import { accessDenied } from './access.mjs';

export function firestoreGameStore(db) {
  return {
    transact(actor, id, change) {
      return db.runTransaction(async (transaction) => {
        const ref = db.collection('games').doc(id);
        const [member, document] = await Promise.all([
          transaction.get(db.collection('members').doc(actor.email)),
          transaction.get(ref),
        ]);
        if (member.data()?.approved !== true) throw accessDenied();
        const game = document.exists ? document.data() : null;
        if (game && game.ownerUid !== actor.uid) throw accessDenied();
        const result = change(game);
        if (Object.hasOwn(result, 'write')) {
          if (result.write === null) transaction.delete(ref);
          else transaction.set(ref, result.write);
        }
        return result.value;
      });
    },
  };
}
