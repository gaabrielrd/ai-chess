import { useState } from 'react';
import { Bot, ChevronDown, LoaderCircle } from 'lucide-react';
import {
  AiConfigurationFields,
  aiLabel,
  AI_MODELS,
  useAiCatalog,
  type AiConfiguration,
} from '@/features/ai-player';
import { Alert, Button, Dialog } from '@/shared/ui';
import { ModelProcessing } from './GameActivity';
import type { RemoteGame } from '../model/remoteGame';
import styles from './GameAiSettings.module.css';

export function GameAiSettings({
  game,
  disabled,
  processing = false,
  error,
  onOpenChange,
  onSave,
}: {
  game: RemoteGame;
  disabled: boolean;
  processing?: boolean;
  error?: string;
  onOpenChange?: (open: boolean) => void;
  onSave: (config: AiConfiguration) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AiConfiguration | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { ready, configurations } = useAiCatalog();
  const value = draft ?? game;
  const changed = value.model !== game.model || value.thinking !== game.thinking;
  const allowed = configurations.some(
    (item) => item.available && item.model === value.model && item.thinking === value.thinking,
  );
  const close = () => {
    if (!saving) {
      setOpen(false);
      onOpenChange?.(false);
      setDraft(null);
      setFailed(false);
    }
  };
  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label={`Configurar IA: ${aiLabel(game)}`}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          onOpenChange?.(true);
        }}
      >
        <span className={styles.avatar}>
          {processing ? <ModelProcessing active /> : <Bot className="icon" aria-hidden="true" />}
        </span>
        <strong>{AI_MODELS.find((item) => item.model === game.model)?.label ?? game.model}</strong>
        <ChevronDown className="icon icon-sm" aria-hidden="true" />
      </button>
      <Dialog
        open={open}
        title="Configurar IA"
        onClose={close}
        dismissible={!saving}
        footer={
          <>
            <Button variant="secondary" disabled={saving} onClick={close}>
              Cancelar
            </Button>
            <Button
              disabled={saving || disabled || !!game.outcome || !ready || !allowed || !changed}
              onClick={() => {
                setSaving(true);
                setFailed(false);
                void onSave({ model: value.model, thinking: value.thinking })
                  .then((success) => {
                    if (success) {
                      setOpen(false);
                      onOpenChange?.(false);
                      setDraft(null);
                    } else setFailed(true);
                  })
                  .catch(() => setFailed(true))
                  .finally(() => setSaving(false));
              }}
            >
              {saving && (
                <LoaderCircle className={`icon icon-sm ${styles.spin}`} aria-hidden="true" />
              )}
              {saving ? 'Salvando…' : 'Aplicar na próxima chamada'}
            </Button>
          </>
        }
      >
        <div className={styles.fields}>
          <p>Próxima chamada: {aiLabel(game)}</p>
          {game.ai.phase === 'thinking' && game.ai.model && game.ai.thinking && (
            <p>
              Em andamento: {aiLabel({ model: game.ai.model, thinking: game.ai.thinking })}. Esta
              chamada mantém sua configuração.
            </p>
          )}
          {open && (
            <AiConfigurationFields
              value={value}
              onChange={setDraft}
              disabled={disabled || saving || !!game.outcome}
            />
          )}
          {failed && (
            <Alert variant="danger">
              {error || 'Não foi possível salvar a configuração. Tente novamente.'}
            </Alert>
          )}
          <p>As opções disponíveis foram validadas para este projeto.</p>
        </div>
      </Dialog>
    </>
  );
}
