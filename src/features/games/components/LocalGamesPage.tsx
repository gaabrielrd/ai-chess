import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Alert,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
} from '@vitru/styleguide';
import { ChessBoard, canClaimDraw, claimableMoves, replay, type Ply } from '@/features/chess';
import {
  newGame,
  moveGame,
  resign,
  offerDraw,
  answerDraw,
  claimDraw,
  type LocalGame,
} from '../model/localGame';
import { browserRepository, type LocalRepository } from '../services/localRepository';
import { useLocalGames } from '../hooks/useLocalGames';
import styles from './LocalGamesPage.module.css';

function outcomeLabel(game: LocalGame) {
  if (!game.outcome) return 'Em andamento';
  return `${game.outcome.winner === null ? 'Empate' : game.outcome.winner === game.human ? 'Você venceu' : 'O computador venceu'} — ${game.outcome.reason}`;
}
export function LocalGamesPage({ repository: provided }: { repository?: LocalRepository }) {
  const [repository] = useState(() => provided ?? browserRepository());
  const { gameId } = useParams();
  const navigate = useNavigate();
  const state = useLocalGames(repository, gameId);
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [confirmation, setConfirmation] = useState<'resign' | LocalGame | null>(null);
  const [intended, setIntended] = useState<Ply | null>(null);
  const game = state.active;
  const humanTurn = game ? replay(game).chess.turn() === game.human : false;
  const choices = game && !game.outcome && !game.drawOffer && humanTurn ? claimableMoves(game) : [];
  const blocked = state.busy || !!state.error;

  async function create() {
    const saved = await state.save(newGame(color), null);
    if (saved) await navigate(`/local/${saved.id}`);
  }
  return (
    <>
      <PageHeader
        title="Modo local"
        description="Oponente aleatório · sem login, Firebase ou modelo de IA"
        actions={<Link to="/">Início</Link>}
      />
      <Alert>
        Jogos salvos apenas neste navegador. O computador sorteia movimentos legais e decisões de
        empate; não há análise estratégica nem chamadas de IA.
      </Alert>
      {state.error && (
        <ErrorState
          description={state.error}
          action={
            <Button variant="secondary" onClick={state.reload}>
              Recarregar jogos
            </Button>
          }
        />
      )}
      {!gameId ? (
        <>
          <Card title="Nova partida">
            <div className={styles.actions}>
              <Select
                label="Sua cor"
                value={color}
                options={[
                  { value: 'w', label: 'Brancas' },
                  { value: 'b', label: 'Pretas' },
                  { value: 'random', label: 'Aleatório' },
                ]}
                onChange={(event) => setColor(event.target.value as typeof color)}
              />
              <Button
                disabled={blocked}
                onClick={() => {
                  void create();
                }}
              >
                Começar jogo local
              </Button>
            </div>
          </Card>
          <Card title="Seus jogos locais">
            {!state.games.length ? (
              <EmptyState
                title="Nenhum jogo local"
                description="Escolha sua cor e comece uma partida."
              />
            ) : (
              <ul className={styles.games}>
                {state.games.map((entry) => (
                  <li key={entry.id}>
                    <Link to={`/local/${entry.id}`}>
                      Partida de {new Date(entry.createdAt).toLocaleString('pt-BR')} —{' '}
                      {entry.human === 'w' ? 'brancas' : 'pretas'} — {outcomeLabel(entry)}
                    </Link>
                    <span>
                      Último movimento: {new Date(entry.lastMoveAt).toLocaleString('pt-BR')}
                    </span>
                    <Button
                      variant="danger"
                      disabled={blocked}
                      onClick={() => setConfirmation(entry)}
                      aria-label={`Excluir partida ${entry.id}`}
                    >
                      Excluir
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : game ? (
        <>
          <Link to="/local">Voltar aos jogos locais</Link>
          <div className={styles.layout}>
            <section aria-label="Partida" className={styles.boardArea}>
              <ChessBoard
                key={game.id}
                position={game}
                human={game.human}
                disabled={blocked || !!game.outcome || !humanTurn || !!game.drawOffer}
                onMove={(move) => {
                  void state.update((current) => moveGame(current, move, 'human'));
                }}
              />
            </section>
            <aside aria-label="Painel de controle e status" className={styles.panel}>
              <Card title="Status">
                <div aria-live="polite" role="status" aria-label="Estado da partida">
                  <p>{outcomeLabel(game)}</p>
                  {!game.outcome && (
                    <p>
                      {game.drawOffer
                        ? 'Aguardando resposta à proposta de empate'
                        : humanTurn
                          ? 'Sua vez'
                          : 'Computador escolhendo um movimento legal'}
                    </p>
                  )}
                  {replay(game).chess.isCheck() && !game.outcome && <p>Xeque!</p>}
                  <p>{game.message}</p>
                </div>
              </Card>
              <Card title="Oponente">
                <p>Movimento aleatório válido</p>
                <p>Modelo e nível de raciocínio não se aplicam ao modo local.</p>
              </Card>
              <Card title="Controles">
                <div className={styles.controls}>
                  {game.drawOffer === 'computer' && (
                    <>
                      <p>O computador propôs empate por sorteio.</p>
                      <Button
                        disabled={blocked}
                        onClick={() => {
                          void state.update((current) => answerDraw(current, true));
                        }}
                      >
                        Aceitar empate
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={blocked}
                        onClick={() => {
                          void state.update((current) => answerDraw(current, false));
                        }}
                      >
                        Recusar empate
                      </Button>
                    </>
                  )}
                  <Button
                    variant="secondary"
                    disabled={blocked || !!game.outcome || !humanTurn || !!game.drawOffer}
                    onClick={() => {
                      void state.update((current) => offerDraw(current, 'human'));
                    }}
                  >
                    Oferecer empate
                  </Button>
                  {humanTurn &&
                    !game.outcome &&
                    !game.drawOffer &&
                    (canClaimDraw(game) || choices.length > 0) && (
                      <>
                        {canClaimDraw(game) ? (
                          <Button
                            variant="secondary"
                            disabled={blocked}
                            onClick={() => {
                              void state.update((current) => claimDraw(current));
                            }}
                          >
                            Reivindicar empate
                          </Button>
                        ) : (
                          <>
                            <Select
                              label="Lance declarado para reivindicar empate"
                              value={
                                intended
                                  ? `${intended.from}${intended.to}${intended.promotion ?? ''}`
                                  : ''
                              }
                              placeholder="Escolha o lance"
                              options={choices.map((move) => ({
                                value: `${move.from}${move.to}${move.promotion ?? ''}`,
                                label: move.san,
                              }))}
                              onChange={(event) =>
                                setIntended(
                                  choices.find(
                                    (move) =>
                                      `${move.from}${move.to}${move.promotion ?? ''}` ===
                                      event.target.value,
                                  ) ?? null,
                                )
                              }
                            />
                            <Button
                              variant="secondary"
                              disabled={blocked || !intended}
                              onClick={() => {
                                void state.update((current) =>
                                  claimDraw(current, intended ?? undefined),
                                );
                              }}
                            >
                              Reivindicar com lance declarado
                            </Button>
                          </>
                        )}
                      </>
                    )}
                  <Button
                    variant="danger"
                    disabled={blocked || !!game.outcome}
                    onClick={() => setConfirmation('resign')}
                  >
                    Desistir
                  </Button>
                </div>
              </Card>
              <Card title="Movimentos">
                <ol className={styles.history}>
                  {game.moves.map((move, index) => (
                    <li key={index}>
                      {move.san} — {move.source === 'human' ? 'Você' : 'Computador aleatório'}
                    </li>
                  ))}
                </ol>
                {!game.moves.length && <p>Nenhum movimento ainda.</p>}
              </Card>
            </aside>
          </div>
        </>
      ) : (
        !state.error && (
          <ErrorState
            title="Partida não encontrada"
            description="Este jogo não existe neste navegador."
            action={<Link to="/local">Voltar à lista</Link>}
          />
        )
      )}
      <Dialog
        open={confirmation !== null}
        title={confirmation === 'resign' ? 'Desistir da partida?' : 'Excluir partida local?'}
        onClose={() => setConfirmation(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmation(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={blocked}
              onClick={() => {
                if (confirmation === 'resign') void state.update(resign);
                else if (confirmation) void state.remove(confirmation);
                setConfirmation(null);
              }}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <p>
          {confirmation === 'resign'
            ? 'A desistência encerra a partida com vitória do computador.'
            : 'A partida e seu histórico serão removidos deste navegador.'}
        </p>
      </Dialog>
    </>
  );
}
