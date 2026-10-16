import { GamePreviewLink } from './GamePreviewLink';
import { TimeControlSelect } from './TimeControlSelect';
import { PlayerClock } from './PlayerClock';
import { useClockNow } from '../hooks/useClockNow';
import { TIME_CONTROLS, type TimeControl } from '../model/timeControl';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Dialog, EmptyState, ErrorState, PageHeader, Select } from '@/shared/ui';
import {
  DEFAULT_DIFFICULTY,
  LOCAL_DIFFICULTIES,
  EvaluationBar,
  type LocalDifficulty,
} from '@/features/ai-player';
import {
  CapturedPieces,
  ChessBoard,
  canClaimDraw,
  claimableMoves,
  replay,
  type Ply,
} from '@/features/chess';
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
import library from './LocalLibrary.module.css';
import {
  ArrowLeft,
  Bot,
  ChevronRight,
  CircleDot,
  Flag,
  Handshake,
  Plus,
  Trash2,
  UserRound,
} from 'lucide-react';

function outcomeLabel(game: LocalGame) {
  if (!game.outcome) return 'Em andamento';
  return `${game.outcome.winner === null ? 'Empate' : game.outcome.winner === game.human ? 'Você venceu' : 'O computador venceu'} — ${game.outcome.reason}`;
}
export function LocalGamesPage({ repository: provided }: { repository?: LocalRepository }) {
  const [repository] = useState(() => provided ?? browserRepository());
  const { gameId } = useParams();
  const navigate = useNavigate();
  const state = useLocalGames(repository, gameId);
  const [creating, setCreating] = useState(false);
  const [timeControl, setTimeControl] = useState<TimeControl>('none');
  const openCreation = () => {
    setTimeControl('none');
    setCreating(true);
  };
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [difficulty, setDifficulty] = useState<LocalDifficulty>(DEFAULT_DIFFICULTY);
  const [confirmation, setConfirmation] = useState<'resign' | LocalGame | null>(null);
  const [intended, setIntended] = useState<Ply | null>(null);
  const game = state.active;
  const clockNow = useClockNow(!!game?.clock?.active);
  const position = game ? replay(game) : null;
  const humanTurn = game ? position!.chess.turn() === game.human : false;
  const choices = game && !game.outcome && !game.drawOffer && humanTurn ? claimableMoves(game) : [];
  const blocked = state.busy || !!state.error;
  const history = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [game?.id, game?.moves.length]);

  async function create() {
    const saved = await state.save(newGame(color, Math.random, difficulty, timeControl), null);
    if (saved) {
      setCreating(false);
      await navigate(`/local/${saved.id}`);
    }
  }
  return (
    <>
      {state.error && !creating && (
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
        <div className={library.page}>
          <PageHeader
            title="Partidas locais"
            description="Seu ritmo, seu navegador. Enfrente o computador e retome quando quiser."
            actions={
              <Button onClick={openCreation}>
                <Plus className="icon icon-sm" aria-hidden="true" />
                Nova partida
              </Button>
            }
          />
          <section className={library.library} aria-label="Seus jogos locais">
            <div className={library.listHeader} aria-hidden="true">
              <span>Partida</span>
              <span>Status</span>
              <span>Último movimento</span>
              <span>
                {state.games.length} {state.games.length === 1 ? 'jogo' : 'jogos'}
              </span>
            </div>
            {!state.games.length ? (
              <div className={library.empty}>
                <Bot className="icon" aria-hidden="true" />
                <EmptyState
                  title="Nenhum jogo local"
                  description="Crie uma partida para começar a jogar contra o computador."
                />
                <Button variant="secondary" disabled={blocked} onClick={openCreation}>
                  Criar primeira partida
                </Button>
              </div>
            ) : (
              <ul className={library.list}>
                {state.games.map((entry) => (
                  <li key={entry.id} className={library.row}>
                    <GamePreviewLink
                      to={`/local/${entry.id}`}
                      className={library.game}
                      loadPosition={() => entry}
                    >
                      <span className={library.identity}>
                        <span className={library.gameIcon}>
                          <Bot className="icon" aria-hidden="true" />
                        </span>
                        <span>
                          <strong>
                            Partida de {new Date(entry.createdAt).toLocaleDateString('pt-BR')}
                          </strong>
                          <span className={library.metadata}>
                            Você de {entry.human === 'w' ? 'brancas' : 'pretas'} ·{' '}
                            {
                              LOCAL_DIFFICULTIES.find((level) => level.value === entry.difficulty)!
                                .label
                            }{' '}
                            · {entry.moves.length} lances ·{' '}
                            {
                              TIME_CONTROLS.find(
                                (control) => control.value === (entry.clock?.preset ?? 'none'),
                              )!.label
                            }
                          </span>
                        </span>
                      </span>
                      <span className={`${library.badge} ${!entry.outcome ? library.active : ''}`}>
                        <CircleDot className="icon icon-sm" aria-hidden="true" />
                        {outcomeLabel(entry)}
                      </span>
                      <time dateTime={entry.lastMoveAt}>
                        {new Date(entry.lastMoveAt).toLocaleDateString('pt-BR')}
                      </time>
                      <span className={library.resume}>
                        {entry.outcome ? 'Consultar' : 'Continuar'}
                        <ChevronRight className="icon icon-sm" aria-hidden="true" />
                      </span>
                    </GamePreviewLink>
                    <Button
                      variant="secondary"
                      disabled={blocked}
                      onClick={() => setConfirmation(entry)}
                      aria-label={`Excluir partida ${entry.id}`}
                    >
                      <Trash2 className="icon icon-sm" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <details className={library.help}>
            <summary>Sobre o modo local</summary>
            <p>
              Jogos salvos apenas neste navegador. O computador usa um motor simples com três
              dificuldades. Decisões de empate são aleatórias; não há chamadas de IA externa.
            </p>
            <Link to="/firebase">Jogar com Gemini</Link>
          </details>
          {creating && (
            <Dialog
              open={creating}
              title="Nova partida local"
              dismissible={!state.busy}
              onClose={() => setCreating(false)}
            >
              <div className={library.form}>
                <p>Escolha sua cor e o nível do computador.</p>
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
                <div className={library.fields}>
                  <Select
                    label="Sua cor"
                    disabled={state.busy}
                    value={color}
                    options={[
                      { value: 'w', label: 'Brancas' },
                      { value: 'b', label: 'Pretas' },
                      { value: 'random', label: 'Aleatório' },
                    ]}
                    onChange={(event) => setColor(event.target.value as typeof color)}
                  />
                  <Select
                    label="Dificuldade"
                    disabled={state.busy}
                    value={difficulty}
                    options={[...LOCAL_DIFFICULTIES]}
                    onChange={(event) => setDifficulty(event.target.value as LocalDifficulty)}
                  />
                </div>
                <TimeControlSelect
                  value={timeControl}
                  onChange={setTimeControl}
                  disabled={state.busy}
                />
                <p>Com relógio, sair ou fechar a página não pausa a partida.</p>
                <Button
                  disabled={blocked}
                  onClick={() => {
                    void create();
                  }}
                >
                  {state.busy ? 'Criando partida…' : 'Começar jogo local'}
                </Button>
              </div>
            </Dialog>
          )}
        </div>
      ) : game ? (
        <>
          <div className={`${styles.layout} ${styles.withEvaluation}`}>
            <section aria-label="Partida" className={styles.boardArea}>
              <h1 className={styles.pageTitle}>Partida local</h1>
              <div className={styles.player}>
                <span className={styles.avatar}>
                  <Bot className="icon" aria-hidden="true" />
                </span>
                <strong>Computador</strong>
                <CapturedPieces
                  pieces={position!.captured[game.human === 'w' ? 'b' : 'w']}
                  by={game.human === 'w' ? 'b' : 'w'}
                  player="Computador"
                />
                <span>
                  Motor ·{' '}
                  {LOCAL_DIFFICULTIES.find((level) => level.value === game.difficulty)!.label}
                </span>
                <PlayerClock
                  clock={game.clock}
                  color={game.human === 'w' ? 'b' : 'w'}
                  now={clockNow}
                />
                <span className={styles.colorTag}>{game.human === 'w' ? 'Pretas' : 'Brancas'}</span>
              </div>
              <div className={styles.boardWithEvaluation}>
                <EvaluationBar position={game} human={game.human} outcome={game.outcome} />
                <ChessBoard
                  key={game.id}
                  position={game}
                  human={game.human}
                  disabled={blocked || !!game.outcome || !humanTurn || !!game.drawOffer}
                  onMove={(move) => {
                    void state.update((current) => moveGame(current, move, 'human'));
                  }}
                />
              </div>
              <div className={styles.player}>
                <span className={styles.avatar}>
                  <UserRound className="icon" aria-hidden="true" />
                </span>
                <strong>Você</strong>
                <CapturedPieces
                  pieces={position!.captured[game.human]}
                  by={game.human}
                  player="Você"
                />
                <span>{humanTurn && !game.outcome ? 'Sua vez de jogar' : 'Modo local'}</span>
                <PlayerClock clock={game.clock} color={game.human} now={clockNow} />
                <span className={styles.colorTag}>{game.human === 'w' ? 'Brancas' : 'Pretas'}</span>
              </div>
            </section>
            <aside aria-label="Painel de controle e status" className={styles.panel}>
              <div className={styles.panelHeader}>
                <Link to="/local">
                  <ArrowLeft className="icon icon-sm" aria-hidden="true" />
                  Voltar aos jogos locais
                </Link>
                <span className={styles.modeBadge}>
                  <CircleDot className="icon icon-sm" aria-hidden="true" />
                  Local
                </span>
              </div>
              <section className={styles.status} aria-label="Status">
                <div aria-live="polite" role="status" aria-label="Estado da partida">
                  <span className={styles.eyebrow}>{outcomeLabel(game)}</span>
                  {!game.outcome && (
                    <h2>
                      {game.drawOffer
                        ? 'Aguardando resposta à proposta de empate'
                        : humanTurn
                          ? 'Sua vez'
                          : 'Computador escolhendo um movimento legal'}
                    </h2>
                  )}
                  {replay(game).chess.isCheck() && !game.outcome && <p>Xeque!</p>}
                  <p className={styles.message}>{game.message}</p>
                </div>
              </section>
              <section className={styles.historySection} aria-label="Histórico de movimentos">
                <div className={styles.historyTitle}>
                  <h3>Movimentos</h3>
                  <span>{game.moves.length} lances</span>
                </div>
                <div className={styles.historyColumns} aria-hidden="true">
                  <span>#</span>
                  <span>Brancas</span>
                  <span>Pretas</span>
                </div>
                {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Região rolável precisa receber foco para leitura pelo teclado. */}
                <div
                  className={styles.historyScroll}
                  ref={history}
                  tabIndex={0}
                  role="region"
                  aria-label="Lista de movimentos"
                >
                  <ol className={styles.history}>
                    {Array.from({ length: Math.ceil(game.moves.length / 2) }, (_, row) => (
                      <li key={row}>
                        <span className={styles.moveNumber}>{row + 1}.</span>
                        {[0, 1].map((offset) => {
                          const index = row * 2 + offset;
                          const move = game.moves[index];
                          return (
                            <span
                              key={offset}
                              data-ply={move ? index : undefined}
                              className={index === game.moves.length - 1 ? styles.latest : ''}
                              aria-label={
                                move
                                  ? `${index + 1}: ${move.san}, ${move.source === 'human' ? 'Você' : 'Computador'}`
                                  : undefined
                              }
                            >
                              {move?.san ?? '—'}
                            </span>
                          );
                        })}
                      </li>
                    ))}
                  </ol>
                  {!game.moves.length && (
                    <div className={styles.noMoves}>
                      <ChevronRight className="icon" aria-hidden="true" />
                      <p>
                        Nenhum movimento ainda.
                        <br />
                        <span>Selecione uma peça para começar.</span>
                      </p>
                    </div>
                  )}
                </div>
                {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
              </section>
              <section className={styles.controlSection} aria-label="Controles">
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
                    <Handshake className="icon icon-sm" aria-hidden="true" />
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
                    <Flag className="icon icon-sm" aria-hidden="true" />
                    Desistir
                  </Button>
                </div>
              </section>
              <details className={styles.help}>
                <summary>Teclado e modo local</summary>
                <p>
                  Use as setas para navegar, Enter para selecionar e Esc para cancelar. O computador
                  usa um motor local; jogos ficam somente neste navegador.
                </p>
              </details>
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
              disabled={blocked || (confirmation === 'resign' && !!game?.outcome)}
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
