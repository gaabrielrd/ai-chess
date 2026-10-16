import { Button } from '@/shared/ui';
import type { Premove } from '@/features/chess';
import styles from './PremoveQueue.module.css';

export function PremoveQueue({
  items,
  message,
  clear,
}: {
  items: readonly Premove[];
  message: string;
  clear: () => void;
}) {
  return (
    <div className={styles.queue}>
      <p role="status" aria-label="Pré-movimentos">
        {items.length
          ? `${items.length} na fila: ${items.map((move, i) => `${i + 1}. ${move.from}–${move.to}${move.promotion ?? ''}`).join(' · ')}`
          : message}
      </p>
      {items.length > 0 && (
        <Button variant="secondary" onClick={() => clear()}>
          Limpar fila (Esc)
        </Button>
      )}
    </div>
  );
}
