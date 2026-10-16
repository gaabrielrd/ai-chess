import { createContext, useContext } from 'react';
import type { AccessState, FirebaseAccess } from '../services/firebaseAccess';

export interface AccessSession {
  access: AccessState;
  service: FirebaseAccess | null;
  busy: boolean;
  error: string;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}
export const AccessContext = createContext<AccessSession | null>(null);
export function useAccessSession() {
  return useContext(AccessContext);
}
