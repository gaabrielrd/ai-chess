import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessContext } from '../model/session';
import { accessError } from '../model/accessError';
import type { AccessState, FirebaseAccess } from '../services/firebaseAccess';

async function loadAccess() {
  const { createFirebaseAccess } = await import('../services/firebaseAccess');
  return createFirebaseAccess();
}
export function AccessProvider({
  enabled = false,
  service: injected,
  load = loadAccess,
  children,
}: {
  enabled?: boolean;
  service?: FirebaseAccess;
  load?: () => Promise<FirebaseAccess>;
  children: ReactNode;
}) {
  const [access, setAccess] = useState<AccessState>({ phase: enabled ? 'checking' : 'signed-out' });
  const [service, setService] = useState<FirebaseAccess | null>(injected ?? null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pending = useRef<Promise<FirebaseAccess> | null>(null),
    operating = useRef(false),
    mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const activate = useCallback(async () => {
    if (service) return service;
    pending.current ??= load();
    try {
      const value = await pending.current;
      if (mounted.current) setService(value);
      return value;
    } catch (failure) {
      pending.current = null;
      throw failure;
    }
  }, [service, load]);
  useEffect(() => {
    if (!enabled || service) return;
    void activate().catch((failure: unknown) => {
      if (mounted.current)
        setAccess({
          phase: 'error',
          message: failure instanceof Error ? failure.message : accessError(failure),
        });
    });
  }, [enabled, service, activate]);
  useEffect(() => {
    if (!service) return;
    return service.subscribe(setAccess);
  }, [service]);
  async function action(kind: 'login' | 'logout') {
    if (operating.current) return;
    operating.current = true;
    setBusy(true);
    setError('');
    try {
      await (await activate())[kind]();
    } catch (failure) {
      if (mounted.current) setError(accessError(failure));
    } finally {
      operating.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <AccessContext.Provider
      value={{
        access,
        service,
        busy,
        error,
        login: () => action('login'),
        logout: () => action('logout'),
        clearError: () => setError(''),
      }}
    >
      {children}
    </AccessContext.Provider>
  );
}
