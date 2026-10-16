import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import styles from './FirebasePage.module.css';
import { AiConnectionTest, AiCatalogProvider } from '@/features/ai-player';
import { NewRemoteGame, RemoteGamePage } from '@/features/games';
import { Alert, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from '@/shared/ui';
import {
  createFirebaseAccess,
  accessError,
  type AccessState,
  type FirebaseAccess,
  type RemoteGameSummary,
} from '../services/firebaseAccess';

function ConnectedPage({ service }: { service: FirebaseAccess }) {
  const { gameId } = useParams();
  const [access, setAccess] = useState<AccessState>({ phase: 'checking' });
  const [games, setGames] = useState<RemoteGameSummary[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(
    () =>
      service.subscribe((state) => {
        setAccess(state);
        setGames(null);
        setError('');
      }),
    [service],
  );
  useEffect(() => {
    if (access.phase !== 'approved' || gameId) return;
    return service.watchGames(access.member, setGames, (message) => {
      setGames(null);
      setError(message);
    });
  }, [access, service, gameId]);
  async function action(kind: 'login' | 'logout') {
    setBusy(true);
    setError('');
    try {
      await service[kind]();
    } catch (failure) {
      setError(accessError(failure));
    } finally {
      setBusy(false);
    }
  }
  if (gameId && access.phase === 'approved')
    return (
      <AiCatalogProvider>
        <RemoteGamePage
          key={`${access.member.uid}:${gameId}`}
          id={gameId}
          ownerUid={access.member.uid}
        />
      </AiCatalogProvider>
    );
  return (
    <div className={styles.page}>
      <PageHeader
        title="Jogos Firebase"
        description="Suas partidas privadas vinculadas à conta Google"
        actions={<Link to="/local">Jogar localmente</Link>}
      />
      {error && <ErrorState description={error} />}
      {access.phase === 'checking' && <LoadingState label="Verificando sessão e aprovação" />}
      {access.phase === 'error' && <ErrorState description={access.message} />}
      {access.phase === 'signed-out' && (
        <Card title="Entre para acessar seus jogos">
          <Button
            disabled={busy}
            onClick={() => {
              void action('login');
            }}
          >
            Entrar com Google
          </Button>
        </Card>
      )}
      {access.phase === 'denied' && (
        <Alert variant="danger" title="Acesso não autorizado">
          Seu e-mail precisa estar aprovado pelo proprietário no console do Firebase.
        </Alert>
      )}
      {access.phase !== 'signed-out' && access.phase !== 'checking' && (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            void action('logout');
          }}
        >
          Sair
        </Button>
      )}
      {access.phase === 'approved' && (
        <>
          <p>Conectado como {access.member.email}</p>
          <AiCatalogProvider key={access.member.uid}>
            <NewRemoteGame key={`new:${access.member.uid}`} />
            <AiConnectionTest key={access.member.uid} />
          </AiCatalogProvider>
          <Card title="Seus jogos">
            {games === null && !error ? (
              <LoadingState label="Carregando seus jogos" />
            ) : games?.length ? (
              <ul>
                {games.map((game) => (
                  <li key={game.id}>
                    <Link to={`/firebase/${game.id}`}>
                      {game.status === 'active' ? 'Retomar partida' : 'Consultar partida'} — último
                      movimento em {new Date(game.lastMoveAt).toLocaleString('pt-BR')}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              !error && (
                <EmptyState
                  title="Nenhum jogo conectado"
                  description="Os jogos locais permanecem separados neste navegador."
                />
              )
            )}
          </Card>
        </>
      )}
      <Alert title="Partidas privadas com IA">
        Crie ou retome uma partida com uma configuração validada de Gemini. As funções do jogo
        precisam estar publicadas no backend.
      </Alert>
    </div>
  );
}
export function FirebasePage({ service: injected }: { service?: FirebaseAccess }) {
  const [connection] = useState(() => {
    try {
      return { service: injected ?? createFirebaseAccess(), error: '' };
    } catch (error) {
      return {
        service: null,
        error: error instanceof Error ? error.message : 'Configuração Firebase indisponível.',
      };
    }
  });
  return connection.service ? (
    <ConnectedPage service={connection.service} />
  ) : (
    <ErrorState description={connection.error} action={<Link to="/local">Jogar localmente</Link>} />
  );
}
