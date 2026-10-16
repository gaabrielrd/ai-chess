export async function loadFirebasePage() {
  const { FirebasePage } = await import('./components/FirebasePage');
  return { Component: FirebasePage };
}

export { AccessProvider } from './components/AccessProvider';
export { HeaderAccount } from './components/HeaderAccount';

export { AdminNavigation } from './components/AdminNavigation';
export { useAccessSession } from './model/session';
export {
  callAccess,
  parseAccessRequest,
  requestError,
  isRequestDenied,
  REQUEST_LABELS,
} from './services/accessRequests';
export type { AccessRequest, RequestStatus, RequestCursor } from './services/accessRequests';

export type { AccessState, FirebaseAccess } from './services/firebaseAccess';
