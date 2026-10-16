import { HttpsError } from 'firebase-functions/v2/https';

export const WEB_APP_ID = '1:190447151292:web:8d4148f58b12619af688b9';
export function accessDenied() {
  return new HttpsError('permission-denied', 'Acesso não autorizado.');
}
export async function authorizeIdentity(request, { getUser }) {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Entre com Google.');
  if (
    request.auth.token?.firebase?.sign_in_provider !== 'google.com' ||
    request.app?.appId !== WEB_APP_ID
  )
    throw accessDenied();
  const user = await getUser(request.auth.uid);
  if (
    user.disabled ||
    !user.emailVerified ||
    !user.email ||
    !user.providerData?.some((provider) => provider.providerId === 'google.com')
  )
    throw accessDenied();
  const email = user.email.toLowerCase();
  return { uid: request.auth.uid, email };
}

export async function authorizeMember(request, dependencies) {
  const actor = await authorizeIdentity(request, dependencies);
  if (!(await dependencies.isApproved(actor.email))) throw accessDenied();
  return actor;
}
