import { BoardPreview, Piece, PieceAppearanceProvider } from '@/features/chess';
import { Button, Input } from '@/shared/ui';
import type { Preferences } from '../model/preferences';
import styles from './Customization.module.css';
const position = {
  moves: [],
  initialFen: 'r2qk2r/ppp2ppp/2nb1n2/3pp3/2B1P3/2NP1N2/PPP2PPP/R2QK2R w KQkq - 0 1',
};
export function PiecePreview({ set }: { set: Preferences['pieces'] }) {
  return (
    <PieceAppearanceProvider value={set}>
      <span className={styles.pieces} aria-hidden="true">
        {(['w', 'b'] as const).map((color) =>
          (['k', 'q', 'r', 'b', 'n', 'p'] as const).map((type) => (
            <span key={`${color}${type}`}>
              <Piece type={type} color={color} />
            </span>
          )),
        )}
      </span>
    </PieceAppearanceProvider>
  );
}
export function SitePreview({ theme }: { theme: Preferences['site'] }) {
  return (
    <span data-theme={theme} className={styles.siteMini} aria-hidden="true">
      <span className={styles.miniHeader}>AI Chess</span>
      <span className={styles.miniPanel}>
        Sua partida <span>Jogar</span>
      </span>
      <span className={styles.miniField}>Nome da partida</span>
    </span>
  );
}
export function BoardPalettePreview({ theme }: { theme: Preferences['board'] }) {
  return (
    <span data-board={theme} className={styles.boardMini} aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className={(Math.floor(i / 4) + (i % 4)) % 2 ? styles.dark : styles.light} />
      ))}
    </span>
  );
}
export function AppearancePreview({ preferences }: { preferences: Preferences }) {
  return (
    <section
      aria-label="Prévia combinada"
      data-theme={preferences.site}
      data-board={preferences.board}
      className={styles.preview}
    >
      <header>
        <strong>AI Chess</strong>
        <span>Prévia</span>
      </header>
      <PieceAppearanceProvider value={preferences.pieces}>
        <BoardPreview position={position} human="w" showHighlights />
      </PieceAppearanceProvider>
      <p className={styles.legend}>Contorno: seleção e xeque · Fundo: último lance</p>
      <div className={styles.previewPanel}>
        <strong>Sua partida</strong>
        <span>Brancas jogam</span>
        <Input label="Nome da partida na prévia" value="Minha partida" readOnly />
        <Button disabled>Jogar</Button>
      </div>
    </section>
  );
}
