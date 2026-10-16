import { EvaluationBar, aiLabel, AI_MODELS, THINKING_LABELS } from '@/features/ai-player';
import { GameAiSettings } from './GameAiSettings';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, Bot, Flag, Handshake, Trash2, UserRound } from 'lucide-react';
import { Button, Dialog, ErrorState, LoadingState, Select } from '@/shared/ui';
import { ChessBoard, canClaimDraw, claimableMoves, replay, type Ply } from '@/features/chess';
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
  const [confirm, setConfirm] = useState<'resign' | 'delete' | null>(null);
  const [intended, setIntended] = useState<Ply | null>(null);
  const history = useRef<HTMLDivElement>(null),
    navigate = useNavigate();
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [game?.moves.length]);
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
  const chess = replay(game).chess,
    humanTurn = chess.turn() === game.human;
  const blocked = state.busy || !state.synced || !!state.error;
  const choices = !game.outcome && !game.drawOffer && humanTurn ? claimableMoves(game) : [];
  const result = game.outcome
    ? `${game.outcome.winner === null ? 'Empate' : game.outcome.winner === game.human ? 'Você venceu' : 'A IA venceu'} — ${game.outcome.reason}`
    : 'Em andamento';
  const status = game.outcome
    ? 'Partida encerrada'
    : !state.synced
      ? 'Aguardando conexão'
      : state.busy
        ? 'Salvando operação'
        : game.drawOffer === 'computer'
          ? 'A IA propôs empate'
          : game.ai.phase === 'error'
            ? 'A IA precisa de uma nova tentativa'
            : humanTurn && !game.drawOffer
              ? 'Sua vez'
              : `Aguardando modelo · tentativa ${game.ai.attempts || 1}/3`;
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
            <span className={styles.avatar}>
              <Bot className="icon" aria-hidden="true" />
            </span>
            <strong>Gemini</strong>
            <span>
              {AI_MODELS.find((item) => item.model === game.model)?.label.replace('Gemini ', '') ??
                game.model}
            </span>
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
              disabled={blocked || !!game.outcome || !humanTurn || !!game.drawOffer}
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
            <span>
              {humanTurn && !game.outcome ? 'Sua vez de jogar' : 'Partida salva no Firebase'}
            </span>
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
          <section className={styles.status} aria-label="Status">
            <div aria-live="polite" role="status" aria-label="Estado da partida">
              <span className={styles.eyebrow}>
                {result} · {THINKING_LABELS[game.thinking]}
              </span>
              <h2>{status}</h2>
              {chess.isCheck() && !game.outcome && <p>Xeque!</p>}
              <p className={styles.message}>{game.ai.error ?? game.message}</p>
            </div>
            {state.needsAi &&
              !state.waiting &&
              !state.leaseActive &&
              (game.ai.phase === 'error' || !!state.error) && (
                <Button
                  onClick={() => {
                    void state.retry();
                  }}
                  disabled={state.busy || !state.synced}
                >
                  Tentar novamente
                </Button>
              )}
            {state.leaseActive && !state.waiting && (
              <p className={styles.message}>
                Uma chamada está em andamento. A partida será atualizada ao concluir.
              </p>
            )}
          </section>
          <GameAiSettings
            game={game}
            disabled={blocked}
            onSave={(config) =>
              state.action('configure', { ...config, settingsRevision: game.settingsRevision ?? 0 })
            }
          />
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
                      return (
                        <span
                          key={offset}
                          data-ply={move ? index : undefined}
                          className={index === game.moves.length - 1 ? styles.latest : ''}
                          title={move?.explanation}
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
              {game.moves
                .filter((move) => move.source === 'ai')
                .map((move, index) => (
                  <details className={styles.help} key={index}>
                    <summary>IA · {move.san}</summary>
                    <p>{move.explanation}</p>
                    <p>
                      {move.model && move.thinking
                        ? aiLabel({ model: move.model, thinking: move.thinking })
                        : ''}
                    </p>
                  </details>
                ))}
            </div>
            {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
          </section>
          <section className={styles.controlSection} aria-label="Controles">
            <div className={styles.controls}>
              {game.drawOffer === 'computer' && (
                <>
                  <Button
                    disabled={blocked}
                    onClick={() => {
                      void state.action('answerDraw', { accept: true });
                    }}
                  >
                    Aceitar empate
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={blocked}
                    onClick={() => {
                      void state.action('answerDraw', { accept: false });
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
                  void state.action('offerDraw');
                }}
              >
                <Handshake className="icon icon-sm" aria-hidden="true" />
                Oferecer empate
              </Button>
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
          <details className={styles.help}>
            <summary>Teclado e conexão</summary>
            <p>
              Setas, Enter e Esc controlam o tabuleiro. Seu lance aparece imediatamente enquanto é
              salvo no Firebase. Ao voltar, a vez da IA continua sem duplicar jogadas.
            </p>
          </details>
        </aside>
      </div>
      <Dialog
        open={confirm !== null}
        title={confirm === 'delete' ? 'Excluir partida?' : 'Desistir da partida?'}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <Button variant="secondary" disabled={state.busy} onClick={() => setConfirm(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={state.busy}
              onClick={() => {
                void (async () => {
                  if (!confirm) return;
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
