import { TimeControlSelect } from './TimeControlSelect';
import type { TimeControl } from '../model/timeControl';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AiConfigurationFields, DEFAULT_AI, useAiCatalog } from '@/features/ai-player';
import { Button, Card, ErrorState, Select } from '@/shared/ui';
import {
  createRemoteGamesService,
  remoteGameError,
  type RemoteGamesService,
} from '../services/remoteGames';
import styles from './NewRemoteGame.module.css';

export function NewRemoteGame({
  service: provided,
  embedded = false,
  onBusyChange,
}: {
  service?: RemoteGamesService;
  embedded?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [service] = useState(() => provided ?? createRemoteGamesService());
  const [config, setConfig] = useState(DEFAULT_AI);
  const { ready } = useAiCatalog();
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [timeControl, setTimeControl] = useState<TimeControl>('none');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pending = useRef<string | null>(null),
    creating = useRef(false);
  const navigate = useNavigate();
  async function create() {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError('');
    pending.current ??= crypto.randomUUID();
    try {
      const result = await service.command({
        action: 'create',
        id: pending.current,
        color,
        timeControl,
        ...config,
      });
      pending.current = null;
      await navigate(`/firebase/${result.id}`);
    } catch (failure) {
      setError(remoteGameError(failure));
    } finally {
      creating.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  const content = (
    <div className={styles.content}>
      <p>Escolha a IA que vai enfrentar e a cor das suas peças.</p>
      <AiConfigurationFields
        value={config}
        disabled={busy}
        onChange={(value) => {
          setConfig(value);
          pending.current = null;
        }}
      />
      <Select
        label="Sua cor"
        value={color}
        disabled={busy}
        options={[
          { value: 'w', label: 'Brancas' },
          { value: 'b', label: 'Pretas' },
          { value: 'random', label: 'Aleatório' },
        ]}
        onChange={(event) => {
          setColor(event.target.value as typeof color);
          pending.current = null;
        }}
      />
      <TimeControlSelect
        value={timeControl}
        disabled={busy}
        onChange={(value) => {
          setTimeControl(value);
          pending.current = null;
        }}
      />
      <p>Com relógio, sair ou fechar a página não pausa a partida.</p>
      <Button
        disabled={busy || !ready}
        onClick={() => {
          void create();
        }}
      >
        {busy ? 'Criando partida…' : 'Começar partida contra IA'}
      </Button>
      {error && <ErrorState description={error} />}
    </div>
  );
  return embedded ? content : <Card title="Nova partida contra IA">{content}</Card>;
}
