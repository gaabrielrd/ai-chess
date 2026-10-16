import { usePremoves } from '../hooks/usePremoves';
import { PremoveQueue } from './PremoveQueue';
import { PlayerClock } from './PlayerClock';
import { EvaluationBar } from '@/features/ai-player';
import { GameAiSettings } from './GameAiSettings';
import { GameActivity, GameSaveState } from './GameActivity';
import { MoveExplanation } from './MoveExplanation';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  ArrowLeft,
  Flag,
  Handshake,
  LoaderCircle,
  RotateCw,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Button, Dialog, ErrorState, LoadingState, Select } from '@/shared/ui';
import {
  CapturedPieces,
  ChessBoard,
  canClaimDraw,
  claimableMoves,
  replay,
  type Ply,
} from '@/features/chess';
import { createRemoteGamesService, type RemoteGamesService } from '../services/remoteGames';
import { useRemoteGame } from '../hooks/useRemoteGame';
import styles from './RemoteGamePage.module.css';

export function RemoteGamePage({
  id,
  ownerUid,
  service: provided,
}: {
  id: string;
  ownerUid: string;
  service?: RemoteGamesService;
}) {
  const [service] = useState(() => provided ?? createRemoteGamesService());
  const state = useRemoteGame(service, id, ownerUid),
    game = state.game;
  const [confirm, setConfirm] = useState<'resign' | 'delete' | 'offerDraw' | 'answerDraw' | null>(
    null,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dismissedOffer, setDismissedOffer] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [intended, setIntended] = useState<Ply | null>(null);
  const history = useRef<HTMLDivElement>(null),
    navigate = useNavigate();
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [game?.moves.length]);
  const premoves = usePremoves({
    scope: `${ownerUid}:${id}`,
    game: state.confirmedGame,
    ready: state.synced && !state.busy && !state.loading,
    failed: !!state.error,
    suspended: !!confirm || settingsOpen,
    submit: (move) => state.action('move', { move }),
  });
  if (state.loading || (!game && !state.synced && !state.error))
    return <LoadingState label="Carregando partida salva" />;
  if (!game)
    return (
      <ErrorState
        title="Partida indisponível"
        description={state.error || 'A partida não existe ou foi excluída.'}
        action={<Link to="/firebase">Voltar aos jogos</Link>}
      />
    );
  const { chess, captured } = replay(game);
  const humanTurn = chess.turn() === game.human;
  const blocked = state.busy || !state.synced || !!state.error;
  const choices = !game.outcome && !game.drawOffer && humanTurn ? claimableMoves(game) : [];
  const processing =
    !game.outcome &&
    !humanTurn &&
    !game.drawOffer &&
    state.synced &&
    !state.busy &&
    !state.error &&
    game.ai.phase !== 'error';
  const offerKey = `${game.id}:${game.computerOfferedAt ?? game.revision}`;
  const incoming = !game.outcome && game.drawOffer === 'computer';
  const drawDialog =
    confirm === 'offerDraw' ||
    confirm === 'answerDraw' ||
    (incoming && dismissedOffer !== offerKey && confirm === null && !settingsOpen);
  const closeDialog = () => {
    if (sending) return;
    setConfirm(null);
    setDialogError('');
    if (incoming) setDismissedOffer(offerKey);
  };
  const submitDraw = async (accept?: boolean) => {
    setSending(true);
    setDialogError('');
    const success = await state.action(
      accept === undefined ? 'offerDraw' : 'answerDraw',
      accept === undefined ? {} : { accept },
    );
    setSending(false);
    if (success) {
      setConfirm(null);
      if (incoming) setDismissedOffer(offerKey);
    } else
      setDialogError('Não foi possível concluir a oferta. Verifique a conexão e tente novamente.');
  };
  return (
    <>
      {state.error && (
        <ErrorState
          description={state.error}
          action={
            <Button variant="secondary" onClick={state.reload}>
              Recarregar partida
            </Button>
          }
        />
      )}
      <div className={`${styles.layout} ${styles.withEvaluation}`}>
        <section aria-label="Partida" className={styles.boardArea}>
          <h1 className={styles.pageTitle}>Partida contra IA</h1>
          <div className={styles.player}>
            <GameAiSettings
              game={game}
              disabled={state.busy || !state.synced}
              processing={processing}
              error={state.error}
              onOpenChange={setSettingsOpen}
              onSave={(config) =>
                state.action('configure', {
                  ...config,
                  settingsRevision: game.settingsRevision ?? 0,
                })
              }
            />
            <CapturedPieces
              pieces={captured[game.human === 'w' ? 'b' : 'w']}
              by={game.human === 'w' ? 'b' : 'w'}
              player="Gemini"
            />
            <GameActivity
              game={game}
              humanTurn={humanTurn}
              check={chess.isCheck()}
              synced={state.synced}
              busy={state.busy}
              waiting={state.waiting || state.leaseActive}
              failed={!!state.error}
            />
            <PlayerClock
              clock={game.clock}
              color={game.human === 'w' ? 'b' : 'w'}
              now={state.clockNow}
            />
            <span className={styles.colorTag}>{game.human === 'w' ? 'Pretas' : 'Brancas'}</span>
          </div>
          <div className={styles.boardWithEvaluation}>
            <EvaluationBar
              position={game}
              human={game.human}
              outcome={game.outcome}
              opponentLabel="IA"
            />
            <ChessBoard
              key={game.id}
              position={game}
              human={game.human}
              disabled={blocked || !!game.outcome || !!game.drawOffer}
              premoves={premoves}
              onMove={(move) => {
                void state.action('move', { move });
              }}
            />
          </div>
          <div className={styles.player}>
            <span className={styles.avatar}>
              <UserRound className="icon" aria-hidden="true" />
            </span>
            <strong>Você</strong>
            <CapturedPieces pieces={captured[game.human]} by={game.human} player="Você" />
            <GameSaveState synced={state.synced} busy={state.busy} failed={!!state.error} />
            <PlayerClock clock={game.clock} color={game.human} now={state.clockNow} />
            <span className={styles.colorTag}>{game.human === 'w' ? 'Brancas' : 'Pretas'}</span>
          </div>
        </section>
        <aside aria-label="Painel de controle e status" className={styles.panel}>
          <div className={styles.panelHeader}>
            <Link to="/firebase">
              <ArrowLeft className="icon icon-sm" aria-hidden="true" />
              Voltar aos jogos
            </Link>
            <span className={styles.modeBadge}>Firebase · IA</span>
          </div>
          {state.needsAi &&
            !state.waiting &&
            !state.leaseActive &&
            (game.ai.phase === 'error' || !!state.error) && (
              <section className={styles.recovery}>
                <p>{game.ai.error || state.error || 'A IA precisa de uma nova tentativa.'}</p>
                <Button
                  onClick={() => {
                    void state.retry();
                  }}
                  disabled={state.busy || !state.synced}
                >
                  <RotateCw className="icon icon-sm" aria-hidden="true" />
                  Tentar novamente
                </Button>
              </section>
            )}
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
            {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Região rolável recebe foco para leitura por teclado. */}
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
                      const index = row * 2 + offset,
                        move = game.moves[index];
                      if (move?.source === 'ai' && move.explanation)
                        return (
                          <MoveExplanation
                            key={offset}
                            move={move}
                            index={index}
                            latest={index === game.moves.length - 1}
                          />
                        );
                      return (
                        <span
                          key={offset}
                          data-ply={move ? index : undefined}
                          className={index === game.moves.length - 1 ? styles.latest : ''}
                          aria-label={
                            move
                              ? `${index + 1}: ${move.san}, ${move.source === 'human' ? 'Você' : 'IA'}`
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
              {!game.moves.length && <p className={styles.noMoves}>Nenhum movimento ainda.</p>}
            </div>
            {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
          </section>
          <PremoveQueue {...premoves} />
          <section className={styles.controlSection} aria-label="Controles">
            <div className={styles.controls}>
              {incoming ? (
                <Button
                  variant="secondary"
                  disabled={blocked}
                  onClick={() => {
                    setConfirm('answerDraw');
                    setDialogError('');
                  }}
                >
                  <Handshake className="icon icon-sm" aria-hidden="true" />
                  Ver oferta de empate
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  disabled={blocked || !!game.outcome || !humanTurn || !!game.drawOffer}
                  onClick={() => {
                    setConfirm('offerDraw');
                    setDialogError('');
                  }}
                >
                  <Handshake className="icon icon-sm" aria-hidden="true" />
                  Oferecer empate
                </Button>
              )}
              {!game.outcome &&
                humanTurn &&
                !game.drawOffer &&
                (canClaimDraw(game) || choices.length > 0) && (
                  <>
                    {!canClaimDraw(game) && (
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
                    )}
                    <Button
                      variant="secondary"
                      disabled={blocked || (!canClaimDraw(game) && !intended)}
                      onClick={() => {
                        void state.action(
                          'claim',
                          intended
                            ? {
                                move: {
                                  from: intended.from,
                                  to: intended.to,
                                  ...(intended.promotion ? { promotion: intended.promotion } : {}),
                                },
                              }
                            : {},
                        );
                      }}
                    >
                      Reivindicar empate
                    </Button>
                  </>
                )}
              <Button
                variant="danger"
                disabled={state.busy || !state.synced || !!game.outcome}
                onClick={() => setConfirm('resign')}
              >
                <Flag className="icon icon-sm" aria-hidden="true" />
                Desistir
              </Button>
              <Button
                variant="secondary"
                disabled={state.busy || !state.synced}
                onClick={() => setConfirm('delete')}
              >
                <Trash2 className="icon icon-sm" aria-hidden="true" />
                Excluir
              </Button>
            </div>
          </section>
        </aside>
      </div>
      <Dialog
        open={drawDialog && !game.outcome && (confirm !== 'answerDraw' || incoming)}
        title={incoming ? 'A IA propôs empate' : 'Oferecer empate?'}
        onClose={closeDialog}
        dismissible={!sending}
        footer={
          <>
            {incoming ? (
              <>
                <Button
                  variant="secondary"
                  disabled={state.busy || !state.synced || sending || !incoming}
                  onClick={() => {
                    void submitDraw(false);
                  }}
                >
                  Recusar empate
                </Button>
                <Button
                  disabled={state.busy || !state.synced || sending || !incoming}
                  onClick={() => {
                    void submitDraw(true);
                  }}
                >
                  Aceitar empate
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" disabled={sending} onClick={closeDialog}>
                  Cancelar
                </Button>
                <Button
                  disabled={
                    state.busy ||
                    !state.synced ||
                    sending ||
                    !!game.outcome ||
                    !humanTurn ||
                    !!game.drawOffer
                  }
                  onClick={() => {
                    void submitDraw();
                  }}
                >
                  {sending ? (
                    <LoaderCircle className={`icon icon-sm ${styles.spin}`} aria-hidden="true" />
                  ) : (
                    <Handshake className="icon icon-sm" aria-hidden="true" />
                  )}
                  {sending ? 'Enviando…' : 'Enviar oferta'}
                </Button>
              </>
            )}
          </>
        }
      >
        <p>
          {incoming
            ? 'Aceitar encerra a partida em empate. Você pode fechar este diálogo e responder depois.'
            : 'A IA poderá aceitar ou recusar. A partida termina em empate apenas se ela aceitar.'}
        </p>
        {sending && <p role="status">Enviando resposta…</p>}
        {dialogError && <p role="alert">{dialogError}</p>}
      </Dialog>
      <Dialog
        open={confirm === 'resign' || confirm === 'delete'}
        title={confirm === 'delete' ? 'Excluir partida?' : 'Desistir da partida?'}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <Button variant="secondary" disabled={state.busy} onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={state.busy || (confirm === 'resign' && !!game.outcome)}
              onClick={() => {
                void (async () => {
                  if (confirm !== 'resign' && confirm !== 'delete') return;
                  const action = confirm;
                  if (await state.action(action)) {
                    setConfirm(null);
                    if (action === 'delete') await navigate('/firebase');
                  }
                })();
              }}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <p>
          {confirm === 'delete'
            ? 'A partida e seu histórico serão removidos da sua conta.'
            : 'A desistência encerra a partida como derrota.'}
        </p>
      </Dialog>
    </>
  );
}
