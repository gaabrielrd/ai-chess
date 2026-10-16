import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { useState } from 'react';
import {
  AccessProvider,
  AdminNavigation,
  HeaderAccount,
  type AccessRequest,
} from '../../src/features/access';
import { AccessRequestPanel } from '../../src/features/access/components/AccessRequestPanel';
import { FirebasePage } from '../../src/features/access/components/FirebasePage';
import { AdminPage } from '../../src/features/admin/components/AdminPage';
import type {
  AccessState,
  FirebaseAccess,
} from '../../src/features/access/services/firebaseAccess';
import type { AccessRequestsService } from '../../src/features/access/services/accessRequests';
import type { AdminRequestsService } from '../../src/features/admin/services/adminRequests';
import { CustomizationProvider } from '../../src/features/customization';
import { Button } from '../../src/shared/ui';
import '../../src/styles/global.css';

// Explicit service injection in a separate test entry; no production switches.
const library = new URLSearchParams(location.search).get('scenario') === 'library';
const initial: AccessRequest = {
  uid: 'alice',
  email: 'alice@example.com',
  status: 'pending',
  createdAt: '2026-10-16T00:00:00.000Z',
};
const profile = { uid: 'admin', email: 'admin@example.com', name: 'Admin', photoURL: null };
let entry: AccessRequest | null = null;
let publish: (value: AccessRequest | null) => void = () => {};
let session: (value: AccessState) => void = () => {};
const requests: AccessRequestsService = {
  submit: () => {
    entry ??= { ...initial };
    publish(entry);
    return Promise.resolve(entry);
  },
  watch: (_uid, _email, next) => {
    publish = next;
    next(entry);
    return () => {
      publish = () => {};
    };
  },
};
const admin: AdminRequestsService = {
  list: (status) =>
    Promise.resolve({ items: entry?.status === status ? [entry] : [], nextCursor: null }),
  decide: (_email, decision) => {
    entry = { ...initial, status: decision, reviewedAt: initial.createdAt, reviewedByUid: 'admin' };
    publish(entry);
    return Promise.resolve(entry);
  },
};
const access: FirebaseAccess = {
  subscribe: (next) => {
    session = next;
    next(
      library
        ? { phase: 'approved', member: profile, profile, isAdmin: true }
        : { phase: 'denied', profile, isAdmin: true },
    );
    return () => {
      session = () => {};
    };
  },
  login: () => Promise.reject(new Error('Login não utilizado nesta fixture.')),
  logout: () => Promise.resolve(),
  watchGames: (_member, next) => {
    next([
      {
        id: 'mobile-remote',
        lastMoveAt: initial.createdAt,
        status: 'active',
        model: 'gemini-3.5-flash-lite',
        thinking: 'default',
        human: 'b',
        movesCount: 12,
      },
    ]);
    return () => {};
  },
};
export function Fixture() {
  const [view, setView] = useState('request');
  return (
    <MemoryRouter>
      <CustomizationProvider>
        <AccessProvider enabled service={access}>
          <HeaderAccount />
          <nav aria-label="Controles da fixture">
            <Button onClick={() => setView('request')}>Ver solicitante</Button>
            <Button onClick={() => setView('admin')}>Ver administrador</Button>
            <Button onClick={() => session({ phase: 'denied', profile })}>Remover role</Button>
            <AdminNavigation />
          </nav>
          <main>
            {library ? (
              <FirebasePage />
            ) : view === 'request' ? (
              <AccessRequestPanel uid="alice" email={initial.email} service={requests} />
            ) : (
              <AdminPage service={admin} />
            )}
          </main>
        </AccessProvider>
      </CustomizationProvider>
    </MemoryRouter>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
