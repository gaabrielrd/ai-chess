import { useEffect, useRef, useState } from 'react';
import { Alert, Button, ErrorState, LoadingState } from '@/shared/ui';
import {
  createAccessRequestsService,
  requestError,
  type AccessRequest,
  type AccessRequestsService,
} from '../services/accessRequests';

export function AccessRequestPanel({
  uid,
  email,
  service = createAccessRequestsService(),
}: {
  uid: string;
  email: string;
  service?: AccessRequestsService;
}) {
  const [client] = useState(service);
  const [entry, setEntry] = useState<AccessRequest | null | undefined>();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0);
  const working = useRef(false),
    mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const stop = client.watch(
      uid,
      email,
      (value) => {
        setEntry(value);
        setError('');
      },
      (failure) => {
        setEntry(undefined);
        setError(requestError(failure));
      },
    );
    return () => {
      mounted.current = false;
      stop();
    };
  }, [client, uid, email, retry]);
  async function submit() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      const value = await client.submit();
      if (value && (value.uid !== uid || value.email !== email.toLowerCase()))
        throw new Error('Identidade incompatível.');
      if (mounted.current)
        setEntry((current) => (current && current.status !== 'pending' ? current : value));
    } catch (failure) {
      if (mounted.current) setError(requestError(failure));
    } finally {
      working.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <>
      {error && (
        <ErrorState
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setError('');
                setEntry(undefined);
                setRetry((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        />
      )}
      {entry === undefined && !error && <LoadingState label="Consultando solicitação" />}
      {entry === null && (
        <Alert title="Solicite acesso à plataforma">
          <p>Envie sua conta para análise dos administradores.</p>
          <Button
            disabled={busy}
            onClick={() => {
              void submit();
            }}
          >
            {busy ? 'Enviando…' : 'Solicitar acesso'}
          </Button>
        </Alert>
      )}
      {entry?.status === 'pending' && (
        <Alert title="Solicitação pendente">
          Seu pedido foi enviado e aguarda análise de um administrador.
        </Alert>
      )}
      {entry?.status === 'rejected' && (
        <Alert variant="danger" title="Solicitação rejeitada">
          Seu pedido não foi aprovado. Um novo envio não está disponível.
        </Alert>
      )}
      {entry?.status === 'approved' && (
        <Alert title="Solicitação aprovada">
          Seu acesso foi aprovado. Aguardando atualização da permissão.
        </Alert>
      )}
    </>
  );
}
