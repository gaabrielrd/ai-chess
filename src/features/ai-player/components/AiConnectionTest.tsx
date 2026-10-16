import { useState } from 'react';
import { Alert, Button, Card, LoadingState } from '@/shared/ui';
import { aiProbeError, testAiConnection, type AiProbeResult } from '../services/backendProbe';
import styles from './AiConnectionTest.module.css';

export function AiConnectionTest({
  run = testAiConnection,
}: {
  run?: () => Promise<AiProbeResult>;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AiProbeResult | null>(null);
  const [error, setError] = useState('');
  async function test() {
    setBusy(true);
    setResult(null);
    setError('');
    try {
      setResult(await run());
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
          Gemini 3.5 Flash-Lite · raciocínio padrão. Envia a posição inicial e valida uma jogada de
          abertura. Não cria uma partida.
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
              {result.model} · {result.san}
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
