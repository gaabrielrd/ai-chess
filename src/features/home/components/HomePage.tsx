import { ArrowRight, CircleDot, LockKeyhole, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <section className={styles.home}>
      <div className={styles.intro}>
        <span className={styles.eyebrow}>SEU ESPAÇO DE XADREZ</span>
        <h1>
          O próximo lance
          <br />é seu.
        </h1>
        <p>Uma mesa para pensar, jogar e continuar de onde parou.</p>
      </div>
      <div className={styles.options}>
        <Link to="/local" className={styles.local}>
          <CircleDot className="icon" aria-hidden="true" />
          <div>
            <h2>Jogar localmente</h2>
            <p>Escolha sua cor e enfrente o motor local em três dificuldades.</p>
            <span>Sem login · salvo neste navegador</span>
          </div>
          <ArrowRight className="icon" aria-hidden="true" />
        </Link>
        <div className={styles.connected}>
          <Sparkles className="icon" aria-hidden="true" />
          <div>
            <h2>Partidas com IA</h2>
            <p>A integração com modelos está em validação.</p>
            <Link to="/firebase">
              Acessar jogos Firebase <ArrowRight className="icon icon-sm" aria-hidden="true" />
            </Link>
          </div>
          <LockKeyhole className="icon" aria-hidden="true" />
        </div>
      </div>
      <p className={styles.footnote}>Xadrez clássico. Sem relógio. No seu ritmo.</p>
    </section>
  );
}
