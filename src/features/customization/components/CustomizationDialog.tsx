import { useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Alert, Button, Dialog } from '@/shared/ui';
import {
  BOARD_THEMES,
  DEFAULT_PREFERENCES,
  PIECE_SETS,
  SITE_THEMES,
  type Preferences,
} from '../model/preferences';
import {
  AppearancePreview,
  BoardPalettePreview,
  PiecePreview,
  SitePreview,
} from './AppearancePreview';
import styles from './Customization.module.css';
function Options<T extends string>({
  title,
  options,
  value,
  onChange,
  preview,
}: {
  title: string;
  options: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
  preview: (id: T) => ReactNode;
}) {
  return (
    <fieldset className={styles.options}>
      <legend>{title}</legend>
      <div>
        {options.map((option) => (
          <Button
            key={option.id}
            variant="secondary"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={styles.option}
          >
            {preview(option.id)}
            <span className={styles.optionLabel}>
              {option.name}
              {value === option.id && <Check className="icon icon-sm" aria-hidden="true" />}
            </span>
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
export function CustomizationDialog({
  preferences,
  warning,
  save,
  close,
}: {
  preferences: Preferences;
  warning: string | null;
  save: (value: Preferences) => void;
  close: () => void;
}) {
  const [draft, setDraft] = useState(preferences);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      open
      title="Personalização"
      onClose={close}
      size="wide"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              setDraft(DEFAULT_PREFERENCES);
              setError(null);
            }}
          >
            Restaurar padrão
          </Button>
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              try {
                save(draft);
                close();
              } catch (failure) {
                setError((failure as Error).message);
              }
            }}
          >
            Aplicar
          </Button>
        </>
      }
    >
      <p>Escolha sua aparência. As alterações só são salvas ao aplicar, neste navegador.</p>
      <p>Durante a partida, o relógio continua correndo.</p>
      {(error || warning) && <Alert variant="danger">{error || warning}</Alert>}
      <div className={styles.layout}>
        <div className={styles.choices}>
          <Options
            title="Peças"
            options={PIECE_SETS}
            value={draft.pieces}
            onChange={(pieces) => setDraft({ ...draft, pieces })}
            preview={(set) => <PiecePreview set={set} />}
          />
          <Options
            title="Cores do site"
            options={SITE_THEMES}
            value={draft.site}
            onChange={(site) => setDraft({ ...draft, site })}
            preview={(theme) => <SitePreview theme={theme} />}
          />
          <Options
            title="Cores do tabuleiro"
            options={BOARD_THEMES}
            value={draft.board}
            onChange={(board) => setDraft({ ...draft, board })}
            preview={(theme) => <BoardPalettePreview theme={theme} />}
          />
        </div>
        <AppearancePreview preferences={draft} />
      </div>
    </Dialog>
  );
}
