import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, Bot, CircleDot, LogIn, Plus, Sparkles } from 'lucide-react';
import {
  AiCatalogProvider,
  AI_MODELS,
  THINKING_LABELS,
  isAiConfiguration,
} from '@/features/ai-player';
import {
  NewRemoteGame,
  RemoteGamePage,
  GamePreviewLink,
  createRemoteGamesService,
} from '@/features/games';
import {
  Alert,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from '@/shared/ui';
import { AccessRequestPanel } from './AccessRequestPanel';
import { AccessProvider } from './AccessProvider';
import { useAccessSession } from '../model/session';
import type { FirebaseAccess, RemoteGameSummary } from '../services/firebaseAccess';
import styles from './FirebasePage.module.css';

function GameLibrary({
  service,
  uid,
  email,
}: {
  service: FirebaseAccess;
  uid: string;
  email: string;
}) {
  const [games, setGames] = useState<RemoteGameSummary[] | null>(null),
    [error, setError] = useState('');
  const [open, setOpen] = useState(false),
    [creating, setCreating] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(
    () => service.watchGames({ uid, email }, setGames, setError),
    [service, uid, email, retry],
  );
  return (
    <div className={styles.page}>
      <PageHeader
        title="Meus jogos"
        description="Suas partidas com Gemini, prontas para continuar."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="icon icon-sm" aria-hidden="true" />
            Nova partida
          </Button>
        }
      />
      {error ? (
        <ErrorState
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setError('');
                setRetry((value) => value + 1);
              }}
            >
              Tentar novamente
            </Button>
          }
        />
      ) : games === null ? (
        <LoadingState label="Carregando seus jogos" />
      ) : games.length ? (
        <section className={styles.library} aria-label="Suas partidas">
          <div className={styles.listHeader} aria-hidden="true">
            <span>Partida</span>
            <span>Último lance</span>
            <span>Estado</span>
            <span />
          </div>
          <ul className={styles.list}>
            {games.map((game) => (
              <li key={game.id}>
                <GamePreviewLink
                  to={`/firebase/${game.id}`}
                  className={styles.game}
                  loadPosition={() => createRemoteGamesService().read(game.id, uid)}
                >
                  <span className={styles.gameIdentity}>
                    <span className={styles.gameIcon}>
                      <Bot className="icon" aria-hidden="true" />
                    </span>
                    <span>
                      <strong>
                        {AI_MODELS.find((item) => item.model === game.model)?.label ??
                          'Partida com Gemini'}
                      </strong>
                      <span className={styles.metadata}>
                        {game.human
                          ? `Você de ${game.human === 'w' ? 'brancas' : 'pretas'}`
                          : 'Xadrez clássico'}
                        {game.movesCount !== undefined ? ` · ${game.movesCount} lances` : ''}
                        {isAiConfiguration(game.model, game.thinking)
                          ? ` · ${THINKING_LABELS[game.thinking]}`
                          : ''}
                      </span>
                    </span>
                  </span>
                  <time dateTime={game.lastMoveAt}>
                    {new Date(game.lastMoveAt).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                  <span
                    className={`${styles.badge} ${game.status === 'active' ? styles.active : ''}`}
                  >
                    <CircleDot className="icon icon-sm" aria-hidden="true" />
                    {game.status === 'active' ? 'Em andamento' : 'Encerrada'}
                  </span>
                  <span className={styles.resume}>
                    {game.status === 'active' ? 'Continuar' : 'Consultar'}
                    <ArrowRight className="icon icon-sm" aria-hidden="true" />
                  </span>
                </GamePreviewLink>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className={styles.empty}>
          <Sparkles className="icon" aria-hidden="true" />
          <EmptyState
            title="Sua primeira partida começa aqui"
            description="Escolha um modelo, seu raciocínio e a cor das suas peças."
          />
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Criar primeira partida
          </Button>
        </section>
      )}
      {games && games.length > 0 && (
        <p className={styles.count}>
          {games.length} {games.length === 1 ? 'partida salva' : 'partidas salvas'} · Somente você
          tem acesso
        </p>
      )}
      <Dialog
        open={open}
        title="Nova partida"
        dismissible={!creating}
        onClose={() => {
          if (!creating) setOpen(false);
        }}
      >
        {open && (
          <AiCatalogProvider>
            <NewRemoteGame embedded onBusyChange={setCreating} />
          </AiCatalogProvider>
        )}
      </Dialog>
    </div>
  );
}
function GeminiContent() {
  const session = useAccessSession()!,
    { gameId } = useParams();
  const { access, service, busy } = session;
  if (access.phase === 'checking') return <LoadingState label="Verificando sessão e aprovação" />;
  if (access.phase === 'error')
    return (
      <div className={styles.page}>
        <ErrorState
          description={access.message}
          action={<Link to="/local">Jogar localmente</Link>}
        />
      </div>
    );
  if (access.phase === 'denied')
    return (
      <div className={styles.page}>
        <PageHeader title="Jogar com Gemini" />
        <Alert variant="danger" title="Acesso não autorizado">
          Sua conta precisa ser aprovada por um administrador para acessar as partidas.
        </Alert>
        {access.canRequest && access.profile && (
          <AccessRequestPanel
            key={access.profile.uid}
            uid={access.profile.uid}
            email={access.profile.email}
          />
        )}
      </div>
    );
  if (access.phase === 'approved' && service)
    return gameId ? (
      <AiCatalogProvider>
        <RemoteGamePage
          key={`${access.member.uid}:${gameId}`}
          id={gameId}
          ownerUid={access.member.uid}
        />
      </AiCatalogProvider>
    ) : (
      <GameLibrary
        key={access.member.uid}
        service={service}
        uid={access.member.uid}
        email={access.member.email}
      />
    );
  return (
    <section className={styles.signIn}>
      <div className={styles.signInIcon}>
        <Sparkles className="icon" aria-hidden="true" />
      </div>
      <p className={styles.eyebrow}>Jogar com Gemini</p>
      <h1>Entre para acessar suas partidas</h1>
      <p>Escolha sua IA, jogue e continue de onde parou.</p>
      <Button
        disabled={busy}
        onClick={() => {
          void session.login();
        }}
      >
        <LogIn className="icon icon-sm" aria-hidden="true" />
        {busy ? 'Entrando…' : 'Entrar com Google'}
      </Button>
      <span className={styles.private}>Acesso privado para contas aprovadas</span>
      <Link to="/local" className={styles.localLink}>
        Jogar localmente
        <ArrowRight className="icon icon-sm" aria-hidden="true" />
      </Link>
    </section>
  );
}
export function FirebasePage({ service }: { service?: FirebaseAccess }) {
  const session = useAccessSession();
  return session && !service ? (
    <GeminiContent />
  ) : (
    <AccessProvider enabled service={service}>
      <GeminiContent />
    </AccessProvider>
  );
}
