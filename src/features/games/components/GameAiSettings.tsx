import { useState } from 'react';
import {
  AiConfigurationFields,
  aiLabel,
  useAiCatalog,
  type AiConfiguration,
} from '@/features/ai-player';
import { Button } from '@/shared/ui';
import type { RemoteGame } from '../model/remoteGame';
import styles from './GameAiSettings.module.css';

export function GameAiSettings({
  game,
  disabled,
  onSave,
}: {
  game: RemoteGame;
  disabled: boolean;
  onSave: (config: AiConfiguration) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<AiConfiguration | null>(null);
  const { ready, configurations } = useAiCatalog();
  const value = draft ?? game;
  const changed = value.model !== game.model || value.thinking !== game.thinking;
  const allowed = configurations.some(
    (item) => item.available && item.model === value.model && item.thinking === value.thinking,
  );
  return (
    <details className={styles.settings}>
      <summary>Configurar IA</summary>
      <p>Próxima chamada: {aiLabel(game)}</p>
      {game.ai.phase === 'thinking' && game.ai.model && game.ai.thinking && (
        <p>
          Em andamento: {aiLabel({ model: game.ai.model, thinking: game.ai.thinking })}. Esta
          chamada mantém sua configuração.
        </p>
      )}
      <AiConfigurationFields
        value={value}
        onChange={setDraft}
        disabled={disabled || !!game.outcome}
      />
      <Button
        variant="secondary"
        disabled={disabled || !!game.outcome || !ready || !allowed || !changed}
        onClick={() => {
          void (async () => {
            if (await onSave({ model: value.model, thinking: value.thinking })) setDraft(null);
          })();
        }}
      >
        Aplicar na próxima chamada
      </Button>
      <p>Novas opções são liberadas em Teste de IA, na lista de jogos.</p>
    </details>
  );
}
