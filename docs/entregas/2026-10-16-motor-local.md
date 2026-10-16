# Motor local com três dificuldades

- **Data**: 2026-10-16
- **Branch**: `codex/local-chess-engine`
- **Plano de origem**: [motor local](../tasks/motor-local.md)

## Objetivo

Controlar o computador nas partidas locais com um motor simples, permitindo
escolher uma dificuldade e continuar a mesma partida depois.

## Funcionalidades entregues

- **Três níveis** — Fácil, Médio (padrão) e Difícil, escolhidos antes da partida
  e exibidos na lista e junto ao computador.
- **Motor no navegador** — busca com profundidade de 1, 2 e 3 meios-lances,
  avaliação de material/posição, detecção de mate/empates automáticos, alfa-beta
  e aprofundamento iterativo. Busca adicional limitada a 10.000 nós/1,2 s.
- **Retomada compatível** — catálogo v1 migra em memória para v2; partidas antigas
  recebem Fácil e preservam histórico e origem dos movimentos aleatórios.
- **Busca cancelável** — pausas cooperativas e cancelamento ao sair ou mudar a
  posição; gravações por revisão continuam impedindo respostas duplicadas.
- **Modo isolado** — funcionamento sem rede, sem dependências novas; empates
  conservam as decisões probabilísticas existentes.

## Critérios de aceite

- [x] Três níveis visíveis, persistidos e restaurados; legado recebe Fácil.
- [x] Computador joga legalmente nas duas cores e encontra mates simples.
- [x] Médio evita captura imediatamente refutada que Fácil não antecipa.
- [x] Busca cede execução e cancelamento descarta respostas antigas.
- [x] Jornada sem chamadas externas e sincronização entre abas sem duplicação.
- [x] Testes, lint, tipos, build, smoke e documentação verificados.

## Arquivos alterados

| Arquivo                                                               | Mudança                                 |
| --------------------------------------------------------------------- | --------------------------------------- |
| `src/features/ai-player/services/localEngine.ts`                      | Motor, dificuldades e cancelamento.     |
| `src/features/ai-player/index.ts`                                     | API pública do motor.                   |
| `src/features/games/model/localGame.ts`                               | Dificuldade e autoria engine.           |
| `src/features/games/services/localRepository.ts`                      | Validação e migração do catálogo.       |
| `src/features/games/hooks/useLocalGames.ts`                           | Orquestração cancelável do computador.  |
| `src/features/games/components/LocalGamesPage.tsx`                    | Seleção e identificação do nível.       |
| `src/features/home/components/HomePage.tsx`                           | Descrição do adversário.                |
| `src/app/components/StyleguidePage.tsx`                               | Referência textual atualizada.          |
| `src/features/ai-player/tests/localEngine.test.ts`                    | Casos táticos e limites.                |
| `src/features/games/tests/LocalGamesPage.test.tsx`                    | Jornada, cancelamento e erro.           |
| `src/features/games/tests/localRepository.test.ts`                    | Compatibilidade e retomada.             |
| `e2e/app.spec.ts`                                                     | Três dificuldades offline e retomada.   |
| `e2e/__screenshots__/darwin/`                                         | Quatro referências visuais atualizadas. |
| `README.md`, `docs/prd.md`, `docs/architecture.md`, `docs/testing.md` | Contrato e limitações do motor.         |
| `AGENTS.md`, `docs/tasks/motor-local.md`                              | Regra vigente e plano.                  |

## Testes

| Teste                                          | Tipo         | O que cobre                                                                                                      |
| ---------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `localEngine.test.ts`                          | Unidade      | Legalidade nas duas cores e três níveis, mate, promoção, xeque, captura refutada, término, cancelamento e prazo. |
| `localRepository.test.ts`                      | Persistência | Migração sem perda, nível inválido, autoria engine e revisão.                                                    |
| `LocalGamesPage.test.tsx`                      | Componente   | Seleção, persistência, reabertura, busca cancelada e erro recuperável.                                           |
| `e2e/app.spec.ts`                              | Chromium     | Três níveis sem rede, retomada e fluxos existentes entre abas.                                                   |
| `e2e/design.spec.ts`, `e2e/styleguide.spec.ts` | Chromium     | Layout, teclado, diálogos e referências visuais.                                                                 |

Saída real da suíte incluída em validate:

```text
 Test Files  20 passed (20)
      Tests  124 passed (124)
All files          |   96.42 |    95.85 |   95.45 |   96.57 |
ℹ tests 57
ℹ pass 57
ℹ fail 0
ℹ tests 7
ℹ pass 7
ℹ fail 0
```

Cobertura: statements 96,42%, branches 95,85%, functions 95,45%, lines 96,57%.

## Validações executadas

Node v24.18.0 e npm 10.6.0 já disponíveis no ambiente. Cópias locais das skills
foram geradas com o comando do projeto antes da validação.

| Comando                                  | Resultado                                             |
| ---------------------------------------- | ----------------------------------------------------- |
| `npm run validate`                       | Verde; 124 testes Vitest, 57 de setup e 7 de backend. |
| `npm run test:e2e -- --update-snapshots` | 14 testes Chromium passaram.                          |
| `npm run check:docs`                     | Verde.                                                |

Trechos reais das saídas:

```text
Verificacao de skills OK: 12 skill(s) validada(s) e sincronizada(s).
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
Smoke test do bundle OK.
14 passed (18.4s)
14 passed (15.9s)
```

Uma rodada E2E concorrente com o build teve 1 falha por HTTP 404 enquanto
`dist` era reconstruída. A execução isolada acima passou nos 14 casos.

Revisão manual do diff: sem achados bloqueadores; nenhuma dependência ou segredo
adicionado. Captura de 1280 × 720 inspecionada visualmente; Chromium verificou
layout também em 1366 × 768 e 1440 × 900.

## Fora do escopo

Stockfish, Elo, análise pós-jogo, relógio, desfazer, alteração de dificuldade
durante a partida, integração remota e deploy.

## Limitações e pendências conhecidas

Motor simples, com horizonte curto e sem quiescência. O orçamento pode reduzir
a profundidade efetiva; a primeira iteração sempre termina. Não há prazo rígido
em computadores lentos. O build mantém aviso de chunk Firebase acima de 500 kB.
CI de PR não executado: entrega local em worktree separada, sem publicação.

## Como verificar manualmente

1. Execute `npm run dev` nesta worktree e abra `/local`.
2. Escolha cor e dificuldade; comece, faça um lance e aguarde a resposta.
3. Volte à lista e reabra; confira nível, posição e histórico.
4. Repita sem conexão após carregar a aplicação e com os outros níveis.
