import { NavLink } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { useAccessSession } from '../model/session';
export function AdminNavigation() {
  const session = useAccessSession();
  if (!session?.access.isAdmin) return null;
  return (
    <NavLink to="/admin">
      <ShieldCheck className="icon icon-sm" aria-hidden="true" />
      Administração
    </NavLink>
  );
}
