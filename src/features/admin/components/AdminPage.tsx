import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Check, RefreshCw, X } from 'lucide-react';
import {
  useAccessSession,
  requestError,
  isRequestDenied,
  REQUEST_LABELS,
  type AccessRequest,
  type RequestCursor,
  type RequestStatus,
} from '@/features/access';
import {
  Alert,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Select,
} from '@/shared/ui';
import {
  createAdminRequestsService,
  type AdminRequestsService,
  type RequestPage,
} from '../services/adminRequests';
import styles from './AdminPage.module.css';

function RequestList({
  service,
  status,
  cursor,
  previous,
  onNext,
  onPrevious,
  onRefresh,
}: {
  service: AdminRequestsService;
  status: RequestStatus;
  cursor: RequestCursor | null;
  previous: boolean;
  onNext: (cursor: RequestCursor) => void;
  onPrevious: () => void;
  onRefresh: () => void;
}) {
  const [page, setPage] = useState<RequestPage | null>(null),
    [error, setError] = useState('');
  const [denied, setDenied] = useState(false),
    [success, setSuccess] = useState('');
  const [selected, setSelected] = useState<{
    entry: AccessRequest;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const active = useRef(false),
    operating = useRef(false);
  useEffect(() => {
    active.current = true;
    let current = true;
    void service
      .list(status, cursor)
      .then((value) => {
        if (current) setPage(value);
      })
      .catch((failure: unknown) => {
        if (current) {
          setError(requestError(failure));
          setDenied(isRequestDenied(failure));
        }
      });
    return () => {
      current = false;
      active.current = false;
    };
  }, [service, status, cursor]);
  async function decide() {
    if (!selected || operating.current) return;
    operating.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await service.decide(selected.entry.email, selected.decision);
      if (!active.current) return;
      setPage(
        (value) =>
          value && { ...value, items: value.items.filter((entry) => entry.email !== result.email) },
      );
      setSuccess(`Pedido de ${result.email}: ${REQUEST_LABELS[result.status].toLowerCase()}.`);
      setSelected(null);
    } catch (failure) {
      if (!active.current) return;
      setError(requestError(failure));
      if (isRequestDenied(failure)) {
        setDenied(true);
        setPage(null);
        setSelected(null);
      }
    } finally {
      operating.current = false;
      if (active.current) setBusy(false);
    }
  }
  if (denied)
    return (
      <Alert variant="danger" title="Acesso administrativo negado">
        {error}
      </Alert>
    );
  return (
    <>
      <div className={styles.toolbar}>
        <p>Solicitações: {REQUEST_LABELS[status].toLowerCase()} · até 20 por página</p>
        <Button variant="secondary" disabled={busy} onClick={onRefresh}>
          <RefreshCw className="icon icon-sm" aria-hidden="true" />
          Atualizar lista
        </Button>
      </div>
      {success && <p role="status">{success}</p>}
      {error && !selected && <ErrorState description={error} />}
      {!page && !error && <LoadingState label="Carregando solicitações" />}
      {page &&
        (page.items.length ? (
          <ul className={styles.list} aria-label="Solicitações de acesso">
            {page.items.map((entry) => (
              <li key={entry.email} className={styles.row}>
                <div>
                  <strong>{entry.email}</strong>
                  <p>
                    <time dateTime={entry.createdAt}>
                      {new Date(entry.createdAt).toLocaleString('pt-BR')}
                    </time>{' '}
                    · {REQUEST_LABELS[entry.status]}
                  </p>
                  {entry.reviewedAt && (
                    <p>Decidido em {new Date(entry.reviewedAt).toLocaleString('pt-BR')}</p>
                  )}
                </div>
                {entry.status === 'pending' && (
                  <div className={styles.actions}>
                    <Button
                      disabled={busy}
                      aria-label={`Aprovar ${entry.email}`}
                      onClick={() => {
                        setError('');
                        setSelected({ entry, decision: 'approved' });
                      }}
                    >
                      <Check className="icon icon-sm" aria-hidden="true" />
                      Aprovar
                    </Button>
                    <Button
                      variant="danger"
                      disabled={busy}
                      aria-label={`Rejeitar ${entry.email}`}
                      onClick={() => {
                        setError('');
                        setSelected({ entry, decision: 'rejected' });
                      }}
                    >
                      <X className="icon icon-sm" aria-hidden="true" />
                      Rejeitar
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="Nenhuma solicitação nesta página"
            description="Atualize a lista ou escolha outra situação."
          />
        ))}
      {page && (
        <div className={styles.actions}>
          <Button variant="secondary" disabled={!previous || busy} onClick={onPrevious}>
            Página anterior
          </Button>
          <Button
            variant="secondary"
            disabled={!page.nextCursor || busy}
            onClick={() => {
              if (page.nextCursor) onNext(page.nextCursor);
            }}
          >
            Próxima página
          </Button>
        </div>
      )}
      <Dialog
        open={!!selected}
        title={selected?.decision === 'rejected' ? 'Rejeitar solicitação' : 'Aprovar solicitação'}
        dismissible={!busy}
        onClose={() => {
          if (!busy) {
            setSelected(null);
            setError('');
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setSelected(null);
                setError('');
              }}
            >
              Cancelar
            </Button>
            <Button
              variant={selected?.decision === 'rejected' ? 'danger' : 'primary'}
              disabled={busy}
              onClick={() => {
                void decide();
              }}
            >
              {busy ? 'Salvando…' : 'Confirmar decisão'}
            </Button>
          </>
        }
      >
        <p>{selected?.entry.email}</p>
        <p>
          {selected?.decision === 'rejected'
            ? 'O usuário continuará sem acesso e não poderá reenviar o pedido.'
            : 'O usuário receberá acesso às suas próprias partidas.'}
        </p>
        {selected && error && <ErrorState description={error} />}
      </Dialog>
    </>
  );
}
function AdminContent({ service }: { service: AdminRequestsService }) {
  const [status, setStatus] = useState<RequestStatus>('pending');
  const [cursors, setCursors] = useState<(RequestCursor | null)[]>([null]);
  const [revision, setRevision] = useState(0);
  const cursor = cursors.at(-1)!;
  return (
    <div className={styles.page}>
      <PageHeader
        title="Solicitações de acesso"
        description="Confira os pedidos e decida quem pode acessar a plataforma."
      />
      <Select
        label="Situação"
        value={status}
        options={Object.entries(REQUEST_LABELS).map(([value, label]) => ({ value, label }))}
        onChange={(event) => {
          setStatus(event.target.value as RequestStatus);
          setCursors([null]);
        }}
      />
      <RequestList
        key={`${status}:${JSON.stringify(cursor)}:${revision}`}
        service={service}
        status={status}
        cursor={cursor}
        previous={cursors.length > 1}
        onNext={(next) => setCursors((values) => [...values, next])}
        onPrevious={() => setCursors((values) => values.slice(0, -1))}
        onRefresh={() => {
          setCursors([null]);
          setRevision((value) => value + 1);
        }}
      />
    </div>
  );
}
export function AdminPage({ service: injected }: { service?: AdminRequestsService }) {
  const session = useAccessSession();
  const [service] = useState(() => injected ?? createAdminRequestsService());
  if (!session || session.access.phase === 'signed-out')
    return (
      <div className={styles.page}>
        <PageHeader title="Administração" />
        <p>Entre com uma conta administradora para continuar.</p>
        <Link to="/firebase">Entrar com Google</Link>
      </div>
    );
  if (session.access.phase === 'checking')
    return <LoadingState label="Verificando acesso administrativo" />;
  if (session.access.phase === 'error') return <ErrorState description={session.access.message} />;
  if (!session.access.isAdmin)
    return (
      <Alert variant="danger" title="Acesso administrativo negado">
        Somente administradores podem consultar e decidir solicitações.
      </Alert>
    );
  return <AdminContent key={session.access.profile?.uid ?? 'admin'} service={service} />;
}
