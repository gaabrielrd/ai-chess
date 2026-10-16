import { useState } from 'react';
import { DEFAULT_AI, aiLabel, type AiConfiguration } from '../model/aiConfiguration';
import { AiConfigurationFields } from './AiCatalog';
import { useAiCatalog } from '../model/aiCatalogContext';
import { Alert, Button, Card, LoadingState } from '@/shared/ui';
import { aiProbeError, testAiConnection, type AiProbeResult } from '../services/backendProbe';
import styles from './AiConnectionTest.module.css';

export function AiConnectionTest({
  run = testAiConnection,
}: {
  run?: (config: AiConfiguration) => Promise<AiProbeResult>;
}) {
  const [config, setConfig] = useState(DEFAULT_AI);
  const catalog = useAiCatalog();
  const selected = catalog.configurations.find(
    (item) => item.model === config.model && item.thinking === config.thinking,
  );
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AiProbeResult | null>(null);
  const [error, setError] = useState('');
  async function test() {
    setBusy(true);
    setResult(null);
    setError('');
    try {
      setResult(await run(config));
      await catalog.reload();
    } catch (failure) {
      setError(aiProbeError(failure));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Teste de IA">
      <div className={styles.content}>
        <p>
          Teste uma combinação por vez. Envia a posição inicial, valida uma abertura e libera a
          combinação para sua conta. Não cria uma partida. Cada teste faz uma chamada de IA.
        </p>
        <AiConfigurationFields
          candidates
          value={config}
          disabled={busy}
          onChange={(value) => {
            setConfig(value);
            setResult(null);
            setError('');
          }}
        />
        <p>
          {selected?.validatedAt
            ? `Teste aprovado em ${new Date(selected.validatedAt).toLocaleString('pt-BR')}`
            : selected?.available
              ? 'Configuração padrão previamente validada no projeto.'
              : 'Aguardando teste nesta conta.'}
        </p>
        <Button
          disabled={busy}
          onClick={() => {
            void test();
          }}
        >
          Testar modelo
        </Button>
        {busy && <LoadingState label="Consultando Gemini e validando a jogada" />}
        {error && (
          <Alert variant="danger" title="Teste não concluído">
            {error}
          </Alert>
        )}
        {result && (
          <Alert title="Conexão validada">
            <p>
              {aiLabel(result)} · {result.san}
            </p>
            <p>{result.explanation}</p>
          </Alert>
        )}
        {!busy && !result && !error && (
          <p>A função precisa estar publicada e o secret Gemini configurado no backend.</p>
        )}
      </div>
    </Card>
  );
}
