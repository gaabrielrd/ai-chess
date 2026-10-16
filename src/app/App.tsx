import { CircleDot, Grid2X2, Sparkles } from 'lucide-react';
import { AccessProvider, HeaderAccount, AdminNavigation } from '@/features/access';
import { NavLink, Outlet, useLocation } from 'react-router';
import { CustomizationProvider } from '@/features/customization';
import styles from './App.module.css';

const PROJECT_NAME = 'AI Chess';

export function App() {
  const location = useLocation();
  return (
    <CustomizationProvider>
      <AccessProvider
        enabled={
          location.pathname === '/admin' ||
          location.pathname.startsWith('/admin/') ||
          location.pathname === '/firebase' ||
          location.pathname.startsWith('/firebase/')
        }
      >
        <div className={styles.app}>
          <a className={styles.skip} href="#workspace">
            Ir para o conteúdo
          </a>
          <header className={styles.header}>
            <NavLink to="/" className={styles.brand} aria-label={`${PROJECT_NAME} — início`}>
              <Grid2X2 className="icon" aria-hidden="true" />
              <span>
                {PROJECT_NAME.split(' ')[0]}
                <span className={styles.brandLight}>
                  {PROJECT_NAME.split(' ').slice(1).join(' ')}
                </span>
              </span>
            </NavLink>
            <span className={styles.separator} />
            <nav className={styles.nav} aria-label="Navegação principal">
              <NavLink to="/local">
                <CircleDot className="icon icon-sm" aria-hidden="true" />
                Partidas locais
              </NavLink>
              <NavLink to="/firebase">
                <Sparkles className="icon icon-sm" aria-hidden="true" />
                Jogar com Gemini
              </NavLink>
              <AdminNavigation />
            </nav>
            <HeaderAccount />
          </header>
          <main id="workspace" className={styles.workspace}>
            <Outlet />
          </main>
        </div>
      </AccessProvider>
    </CustomizationProvider>
  );
}
