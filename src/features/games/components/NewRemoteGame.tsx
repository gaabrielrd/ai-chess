import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, ErrorState, Select } from '@/shared/ui';
import {
  createRemoteGamesService,
  remoteGameError,
  type RemoteGamesService,
} from '../services/remoteGames';
import styles from './NewRemoteGame.module.css';

export function NewRemoteGame({ service: provided }: { service?: RemoteGamesService }) {
  const [service] = useState(() => provided ?? createRemoteGamesService());
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pending = useRef<string | null>(null),
    creating = useRef(false);
  const navigate = useNavigate();
  async function create() {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    setError('');
    pending.current ??= crypto.randomUUID();
    try {
      const result = await service.command({ action: 'create', id: pending.current, color });
      pending.current = null;
      await navigate(`/firebase/${result.id}`);
    } catch (failure) {
      setError(remoteGameError(failure));
    } finally {
      creating.current = false;
      setBusy(false);
    }
  }
  return (
    <Card title="Nova partida contra IA">
      <div className={styles.content}>
        <p>Gemini 3.5 Flash-Lite · raciocínio padrão · salvo na sua conta</p>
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
        <Button
          disabled={busy}
          onClick={() => {
            void create();
          }}
        >
          {busy ? 'Criando partida…' : 'Começar partida contra IA'}
        </Button>
        {error && <ErrorState description={error} />}
      </div>
    </Card>
  );
}
