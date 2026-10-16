import { FieldPath } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { authorizeIdentity, accessDenied } from './access.mjs';

const statuses = ['pending', 'approved', 'rejected'];
const pageSize = 20;
const invalid = () => new HttpsError('invalid-argument', 'Pedido de acesso inválido.');
const conflict = () => new HttpsError('aborted', 'O pedido mudou. Atualize a lista.');
function emailValue(value) {
  return (
    typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(value) &&
    value === value.toLowerCase()
  );
}
function validDate(value) {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}
function command(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.action !== 'string')
    throw invalid();
  const commands = {
    request: ['action'],
    own: ['action'],
    list: ['action', 'status', 'cursor'],
    decide: ['action', 'email', 'decision'],
  };
  const fields = Object.hasOwn(commands, data.action) ? commands[data.action] : null;
  if (!fields || Object.keys(data).some((key) => !fields.includes(key))) throw invalid();
  if (
    data.action === 'decide' &&
    (!emailValue(data.email) || !['approved', 'rejected'].includes(data.decision))
  )
    throw invalid();
  if (data.action === 'list') {
    if (!statuses.includes(data.status)) throw invalid();
    if (
      data.cursor !== undefined &&
      data.cursor !== null &&
      (typeof data.cursor !== 'object' ||
        Array.isArray(data.cursor) ||
        Object.keys(data.cursor).sort().join(',') !== 'createdAt,email' ||
        !validDate(data.cursor.createdAt) ||
        !emailValue(data.cursor.email))
    )
      throw invalid();
  }
  return data;
}
function record(data) {
  if (
    !data ||
    typeof data.uid !== 'string' ||
    !data.uid ||
    !emailValue(data.email) ||
    !statuses.includes(data.status) ||
    !validDate(data.createdAt) ||
    (data.status !== 'pending' &&
      (!validDate(data.reviewedAt) ||
        typeof data.reviewedByUid !== 'string' ||
        !data.reviewedByUid))
  )
    throw new HttpsError('failed-precondition', 'Formato de solicitação incompatível.');
  return {
    uid: data.uid,
    email: data.email,
    status: data.status,
    createdAt: data.createdAt,
    ...(data.status === 'pending'
      ? {}
      : {
          reviewedAt: data.reviewedAt,
          reviewedByUid: data.reviewedByUid,
        }),
  };
}
export function createAccessRequestService({ getUser, store }) {
  return async (request) => {
    const actor = await authorizeIdentity(request, { getUser });
    if (!emailValue(actor.email)) throw accessDenied();
    const data = command(request.data);
    return store.transact(async (tx) => {
      const member = await tx.member(actor.email);
      if (data.action === 'list' || data.action === 'decide') {
        if (member?.role !== 'admin') throw accessDenied();
        if (data.action === 'list') {
          const entries = (await tx.list(data.status, data.cursor, pageSize + 1)).map(record);
          const items = entries.slice(0, pageSize);
          const last = items.at(-1);
          return {
            items,
            nextCursor:
              entries.length > pageSize ? { email: last.email, createdAt: last.createdAt } : null,
          };
        }
        const pending = await tx.request(data.email);
        if (!pending) throw new HttpsError('not-found', 'Solicitação não encontrada.');
        const current = record(pending);
        if (current.email !== data.email) throw conflict();
        if (current.status === data.decision) return { request: current };
        if (current.status !== 'pending') throw conflict();
        const target = await tx.member(data.email);
        if (data.decision === 'rejected' && target?.approved === true) throw conflict();
        const decided = {
          ...current,
          status: data.decision,
          reviewedAt: new Date().toISOString(),
          reviewedByUid: actor.uid,
        };
        tx.saveRequest(data.email, decided);
        if (data.decision === 'approved') tx.approve(data.email);
        return { request: decided };
      }
      const existing = await tx.request(actor.email);
      if (existing) {
        const own = record(existing);
        if (own.uid !== actor.uid || own.email !== actor.email) throw accessDenied();
        return { request: own };
      }
      if (data.action === 'own' || member?.approved === true) return { request: null };
      const created = { ...actor, status: 'pending', createdAt: new Date().toISOString() };
      tx.saveRequest(actor.email, created);
      return { request: created };
    });
  };
}

export function firestoreAccessRequestStore(db) {
  const members = db.collection('members'),
    requests = db.collection('accessRequests');
  return {
    transact: (operation) =>
      db.runTransaction((transaction) =>
        operation({
          member: async (email) => (await transaction.get(members.doc(email))).data(),
          request: async (email) => (await transaction.get(requests.doc(email))).data(),
          list: async (status, cursor, limit) => {
            let query = requests
              .where('status', '==', status)
              .orderBy('createdAt', 'desc')
              .orderBy(FieldPath.documentId(), 'asc');
            if (cursor) query = query.startAfter(cursor.createdAt, cursor.email);
            return (await transaction.get(query.limit(limit))).docs.map((doc) => doc.data());
          },
          saveRequest: (email, value) => transaction.set(requests.doc(email), value),
          approve: (email) =>
            transaction.set(members.doc(email), { approved: true }, { merge: true }),
        }),
      ),
  };
}
