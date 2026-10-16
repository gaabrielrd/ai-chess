import { ArrowRight, CircleDot, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import styles from './HomePage.module.css';

export function HomePage() {
  return (
    <section className={styles.home} aria-labelledby="home-title">
      <div className={styles.intro}>
        <span className={styles.eyebrow}>XADREZ, NO SEU RITMO</span>
        <h1 id="home-title">
          AI <span>Chess</span>
        </h1>
        <p>Escolha como jogar: pratique com o motor local ou enfrente o Gemini.</p>
      </div>
      <nav className={styles.options} aria-label="Escolha como jogar">
        <Link
          to="/local"
          className={styles.option}
          aria-labelledby="home-local-title"
          aria-describedby="home-local-description home-local-details"
        >
          <CircleDot className="icon" aria-hidden="true" />
          <div>
            <h2 id="home-local-title">Jogar localmente</h2>
            <p id="home-local-description">
              Escolha sua cor e pratique com o motor local em três dificuldades.
            </p>
            <span id="home-local-details">Sem login · partidas salvas neste navegador</span>
          </div>
          <ArrowRight className={`icon ${styles.arrow}`} aria-hidden="true" />
        </Link>
        <Link
          to="/firebase"
          className={styles.option}
          aria-labelledby="home-gemini-title"
          aria-describedby="home-gemini-description home-gemini-details"
        >
          <Sparkles className="icon" aria-hidden="true" />
          <div>
            <h2 id="home-gemini-title">Jogar com Gemini</h2>
            <p id="home-gemini-description">
              Enfrente os modelos Gemini e acompanhe a explicação de cada lance da IA.
            </p>
            <span id="home-gemini-details">Login com Google · partidas salvas na sua conta</span>
          </div>
          <ArrowRight className={`icon ${styles.arrow}`} aria-hidden="true" />
        </Link>
      </nav>
      <p className={styles.accessNote}>
        Primeiro acesso ao Gemini? Entre com Google e solicite acesso. Um administrador analisa seu
        pedido.
      </p>
      <p className={styles.footnote}>Xadrez clássico. Jogue, salve e continue depois.</p>
    </section>
  );
}
