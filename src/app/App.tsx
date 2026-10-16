import { CircleDot, Grid2X2, Palette, Sparkles } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';
import styles from './App.module.css';

const PROJECT_NAME = 'AI Chess';

export function App() {
  return (
    <div className={styles.app}>
      <a className={styles.skip} href="#workspace">
        Ir para o conteúdo
      </a>
      <header className={styles.header}>
        <NavLink to="/" className={styles.brand} aria-label={`${PROJECT_NAME} — início`}>
          <Grid2X2 className="icon" aria-hidden="true" />
          <span>
            {PROJECT_NAME.split(' ')[0]}
            <span className={styles.brandLight}>{PROJECT_NAME.split(' ').slice(1).join(' ')}</span>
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
            Acesso conectado
          </NavLink>
        </nav>
        <NavLink className={styles.designLink} to="/styleguide" aria-label="Styleguide">
          <Palette className="icon icon-sm" aria-hidden="true" />
          Interface
        </NavLink>
      </header>
      <main id="workspace" className={styles.workspace}>
        <Outlet />
      </main>
    </div>
  );
}
