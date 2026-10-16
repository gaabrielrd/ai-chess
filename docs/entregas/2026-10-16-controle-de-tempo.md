# Controle de tempo nas partidas

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [controle de tempo](../tasks/controle-de-tempo.md)

## Objetivo

Permitir criar partidas locais e Gemini com relógio opcional, sem pausa e com
resultado automático quando o lado ativo fica sem tempo.

## Funcionalidades entregues

- **Seleção na criação** — Sem controle de tempo é o padrão de cada criação.
  Presets Bullet 1+0/2+1, Blitz 3+0/3+2/5+0/5+3, Rapid 10+0/10+5/15+10 e
  Clássico 30+0/30+20/60+0 ficam disponíveis com configuração fixa por partida.
- **Relógios por jogador** — saldos independentes aparecem nas faixas de jogadores,
  com destaque e ícone para o lado ativo. Incremento só após lance válido.
- **Sem pausa** — promoção, confirmação, oferta de empate, erros, processamento,
  saída e fechamento da página não interrompem a contagem lógica.
- **Derrota por tempo** — a expiração precede novas ações e descarta respostas
  tardias do computador. Resultados anteriores permanecem finais.
- **Retomada e compatibilidade** — prazos persistidos sobrevivem ao fechamento.
  O catálogo local migra v1/v2 para v3 sem relógio, mantendo histórico e dificuldade;
  registros inválidos são preservados. Partidas remotas antigas também continuam
  sem relógio.
- **Autoridade no backend** — o servidor cria os saldos e decide expiração nas
  transações, mantendo aprovação e propriedade. O cliente envia somente o preset.

## Critérios de aceite

- [x] Padrão sem relógio em cada criação e todos os presets disponíveis.
- [x] Tempo somente do lado ativo e incremento único por lance válido.
- [x] Expiração no limite exato vence a jogada; mate anterior permanece definitivo.
- [x] Promoção e diálogos não pausam; fechar e retomar não recupera tempo.
- [x] Abas concorrentes não duplicam incremento ou resultado.
- [x] IA perde por tempo e respostas tardias/retries não alteram o encerramento.
- [x] Partidas antigas continuam sem controle de tempo.
- [x] Relógios locais e Gemini preservam o tabuleiro nas três resoluções previstas.
- [x] Backend rejeita saldos forjados e alteração do preset em partidas existentes.

## Arquivos alterados

| Arquivos                                                                                                                 | Mudança                                                                  |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `src/features/games/model/timeControl.ts`                                                                                | Catálogo, cálculo, validação, transições e expiração.                    |
| `src/features/games/model/localGame.ts`, `model/remoteGame.ts`                                                           | Estado de relógio e integração com ações e leitura.                      |
| `src/features/games/services/localRepository.ts`, `services/remoteGames.ts`                                              | Migração v3, prazo sob lock e comando reconcile.                         |
| `src/features/games/hooks/useLocalGames.ts`, `hooks/useRemoteGame.ts`, `hooks/useClockNow.ts`                            | Reconciliação e atualização visual sem gravar ticks.                     |
| `src/features/games/components/TimeControlSelect.tsx`, `components/PlayerClock.tsx`, `components/PlayerClock.module.css` | Controles e relógios acessíveis com tokens locais.                       |
| `src/features/games/components/LocalGamesPage.tsx`, `components/NewRemoteGame.tsx`, `components/RemoteGamePage.tsx`      | Criação e faixas de jogadores nos dois modos.                            |
| `functions/src/timeControl.mjs`, `functions/src/games.mjs`, `functions/src/gameRules.mjs`                                | Autoridade de tempo e integração transacional com a IA.                  |
| `src/features/games/tests/`, `functions/tests/games.test.mjs`                                                            | Testes de domínio, serviços, componentes e backend.                      |
| `e2e/time-control.spec.ts`, `e2e/fixtures/game.tsx`                                                                      | Relógio controlado, retomada, concorrência e geometria real no Chromium. |
| `README.md`, `AGENTS.md`, `docs/prd.md`, `docs/architecture.md`, `docs/styleguide.md`, `docs/testing.md`                 | Escopo, uso e regras atuais.                                             |
| `docs/decisions/0023-controle-de-tempo.md`, `docs/tasks/controle-de-tempo.md`                                            | Decisões e estado do plano.                                              |

## Testes

| Teste                                                              | Tipo                | O que cobre                                                                                          |
| ------------------------------------------------------------------ | ------------------- | ---------------------------------------------------------------------------------------------------- |
| `timeControl.test.ts`                                              | Unidade             | Presets, turnos, limites, incremento, fim e validação.                                               |
| `localRepository.test.ts`                                          | Persistência        | Migração, confirmação sob lock, concorrência, dados inválidos e falha de escrita.                    |
| `LocalGamesPage.test.tsx`                                          | Componente          | Seleção padrão, reabertura do formulário, promoção sem pausa e expiração na lista.                   |
| `NewRemoteGame.test.tsx`, `remoteGame.test.ts`, `remoteFixture.ts` | Componente/contrato | Preset enviado e leitura compatível dos relógios remotos.                                            |
| `RemoteGamePage.test.tsx`                                          | Componente          | Expiração solicitada e resultado somente após confirmação do servidor.                               |
| `functions/tests/games.test.mjs`                                   | Backend             | Paridade de catálogo/cálculo, payloads forjados, incremento único, prazo, geração e resposta tardia. |
| `e2e/time-control.spec.ts`                                         | Chromium            | Layout local/Gemini, sem pausa, retomada e duas abas expirando uma partida.                          |

Saída real da validação completa final:

```text
Test Files  32 passed (32)
     Tests  228 passed (228)
All files          |   95.51 |    93.48 |   95.04 |   96.51 |
ℹ tests 60
ℹ pass 60
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando                                        | Resultado                                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm run validate`                             | Verde: skills, arquitetura, docs, styleguide estrito, formato, lint, cobertura, ferramentas, backend, tipos, build e smoke HTTP. |
| `npm run test:e2e`                             | Verde: 36 testes Chromium, incluindo seis cenários de relógio.                                                                   |
| `npm run test:e2e -- e2e/time-control.spec.ts` | Verde: seis cenários de relógio no Chromium.                                                                                     |
| `git diff --check`                             | Verde.                                                                                                                           |

Saída real da verificação específica no navegador:

```text
6 passed (6.0s)
36 passed (31.8s)
```

Node 24.18.0 e npm 10.6.0. O npm padrão do host era 11.16.0; os gates completos
usaram o npm 10.6.0 já disponível no cache local. Smoke HTTP e Chromium exigiram
execução fora do sandbox para abrir portas em loopback.

O build apresenta avisos de PostCSS e chunk acima de 500 kB; não impediram a
validação. O E2E também emite avisos de configuração nativa futura do Vite e das
variáveis de cor do terminal. Nenhum limite de cobertura foi reduzido.

## Fora do escopo

Controles personalizados, correspondência, delay Bronstein, controles por etapas,
novos modelos, multiplayer, dependências novas e publicação remota automática.

## Limitações e pendências conhecidas

- O modo local depende do relógio e armazenamento do dispositivo.
- A exibição remota usa horário do dispositivo; a decisão permanece no servidor.
- Sem cliente aberto, o prazo continua valendo, mas o resultado remoto é gravado na
  próxima reconciliação/ação; não há agendador adicional nem execução contínua da IA.
- Os testes remotos usam dependências injetadas; Chromium usa a fixture exclusiva
  do build E2E. Não comprovam implantação, autenticação real ou inferência real.
- O backend aiChessGame foi publicado a pedido do usuário em 2026-10-16, conforme
  o registro abaixo. Regras, índices e configuração Firebase não foram alterados.
- A regra de derrota por tempo segue o pedido do usuário e difere da exceção da
  FIDE 6.9, conforme a [ADR 0023](../decisions/0023-controle-de-tempo.md).
- CI e pull request não foram executados como parte desta entrega local.

## Como verificar manualmente

1. Execute `npm run dev`, abra Partidas locais e selecione Nova partida.
2. Confira Sem controle de tempo como padrão e crie uma partida Bullet 1+0.
3. Confira dois relógios; abra a confirmação de desistência e deixe o tempo acabar.
4. Feche o diálogo: o resultado deve indicar Tempo esgotado e bloquear movimentos.
5. Crie outra partida, feche a aba e retome após o prazo: o tempo não deve reiniciar.
6. No ambiente Gemini com o backend atualizado e acesso aprovado, repita a criação
   e confira a confirmação do resultado pelo servidor.

## Publicação do backend — 2026-10-16

Publicação solicitada explicitamente pelo usuário após a implementação do
commit `935c0a8`. Executado somente o destino aiChessGame do codebase ai-chess:

```bash
firebase deploy --only functions:ai-chess:aiChessGame --project timekeeper-d9a0a --non-interactive
```

Saída real:

```text
✔  functions[ai-chess:aiChessGame(us-central1)] Successful update operation.
✔  Deploy complete!
```

A consulta posterior com gcloud confirmou:

```text
name: projects/timekeeper-d9a0a/locations/us-central1/functions/aiChessGame
state: ACTIVE
runtime: nodejs24
revision: aichessgame-00004-sig
updateTime: 2026-10-16T20:53:59.997934506Z
```

Não foram publicados Hosting, regras/índices Firestore ou outras funções. A
verificação confirma implantação ativa, sem executar inferência real ou criar
partidas na conta do usuário. A alteração documental foi conferida com Prettier,
check:docs e git diff --check; o código permanece o já validado na implementação.
