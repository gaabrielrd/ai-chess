# Solicitações de acesso e painel administrativo

- **Data**: 2026-10-16
- **Branch**: `codex/solicitacoes-acesso-admin`
- **Plano de origem**: [solicitações de acesso](../tasks/solicitacoes-acesso-painel-admin.md)

## Objetivo

Permitir que contas Google solicitem acesso e que administradores aprovem ou
rejeitem pedidos pelo aplicativo, mantendo a autorização efetiva no backend.

## Funcionalidades entregues

- **Solicitar acesso** — conta verificada envia um único pedido explícito e
  acompanha pendência ou decisão. Aprovação abre a biblioteca sem novo login;
  rejeição não permite reenvio.
- **Revisar pedidos** — `/admin` lista pendentes por padrão, filtra situações e
  pagina em grupos de 20, com confirmação acessível para aprovar ou rejeitar.
- **Autorização administrativa** — role admin no próprio membro permite revisar,
  independentemente da aprovação para jogar. Perda de role limpa dados e diálogos.
- **Integridade** — decisão e aprovação são atômicas, preservam outros campos do
  membro e registram data/responsável. Repetição é idempotente, decisão oposta ou
  rejeição de membro aprovado externamente gera conflito.
- **Isolamento** — usuários consultam somente o próprio pedido; clientes não
  gravam solicitações, decisões, roles ou aprovação diretamente. Administradores
  não ganham acesso a jogos alheios. Modo local continua sem Firebase.

## Critérios de aceite

- [x] Pedido explícito e idempotente, vinculado a UID/e-mail verificado.
- [x] Situações pendente, aprovado e rejeitado acompanhadas sem novo login.
- [x] Sem acesso a jogos ou IA antes da aprovação; role não substitui aprovação.
- [x] Listagem/decisão verificam role no backend, inclusive em chamadas diretas.
- [x] Consulta própria privada; cliente não altera role, aprovação ou decisão.
- [x] Filtro, paginação e estados de carregamento, vazio, sucesso, erro e acesso negado.
- [x] Aprovação atômica preserva campos e role; rejeição não permite reenvio.
- [x] Decisões concorrentes não contradizem a persistência; repetição é idempotente.
- [x] Revogação, saída e respostas atrasadas não preservam dados administrativos.
- [x] Confirmações por teclado, foco contido, Esc e bloqueio durante salvamento.
- [x] Regressões existentes de membros, jogos, modo local e identidade visual passaram.
- [x] Revisão local do diff e captura do painel inspecionada sem problemas de layout.

## Arquivos alterados

| Arquivo ou grupo                                                                                                | Mudança                                                              |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `functions/src/access.mjs`                                                                                      | Separa identidade de aprovação, preservando autorização dos jogos.   |
| `functions/src/accessRequests.mjs` e `functions/src/index.mjs`                                                  | Serviço, transações e callable aiChessAccess sem secret Gemini.      |
| `firebase/firestore.rules` e `firebase/firestore.indexes.json`                                                  | Get próprio por UID/e-mail, escritas/list negados e índice composto. |
| `src/features/access/`                                                                                          | Sessão com role, navegação admin, solicitação e validação de dados.  |
| `src/features/admin/`                                                                                           | Painel, filtro, paginação e decisões confirmadas.                    |
| `src/app/App.tsx` e `src/app/routes/index.tsx`                                                                  | Rota administrativa e ativação sob demanda.                          |
| `functions/tests/accessRequests.test.mjs` e `scripts/firebase/`                                                 | Autorização e concorrência, com transações reais no emulador.        |
| `e2e/access-admin.spec.ts`, `e2e/fixtures/`, `vite.e2e.config.ts`, `playwright.config.ts` e `tsconfig.e2e.json` | Jornadas Chromium com serviços injetados somente no build E2E.       |
| `AGENTS.md`, `README.md` e `docs/`                                                                              | Regras da funcionalidade, operação, testes, plano e ADR 0022.        |

## Testes

| Teste                                       | Tipo                   | O que cobre                                                                                                       |
| ------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `functions/tests/accessRequests.test.mjs`   | Backend                | Identidade, App Check, argumentos forjados, estados, role, conflitos e paginação.                                 |
| `scripts/firebase/accessRequests.test.mjs`  | Integração no emulador | Pedidos concorrentes, decisões opostas, aprovação atômica, preservação, revogação e datas iguais.                 |
| `scripts/firebase/firestore.rules.test.mjs` | Regras reais           | Pedido próprio, UID diferente, listagem/escritas negadas inclusive para admin e autoatribuição de role negada.    |
| Testes de `access`                          | Serviço e componente   | Role confirmada pelo servidor, envio, falhas, decisão ao vivo, respostas atrasadas e aprovação sem novo login.    |
| Testes de `admin`                           | Serviço e componente   | Proteção da rota, filtro, paginação, conflitos, confirmação, duplicação, revogação e descarte de resposta antiga. |
| `e2e/access-admin.spec.ts`                  | Chromium               | Solicitar, aprovar/rejeitar, teclado, modalidade, foco, perda de role e rota real sem configuração.               |

Trechos reais das saídas:

```text
 Test Files  30 passed (30)
      Tests  198 passed (198)
All files          |   95.47 |    93.28 |   95.19 |   96.35 |
ℹ tests 60
ℹ pass 60
ℹ tests 31
ℹ pass 31
```

```text
ℹ tests 22
ℹ pass 22
ℹ fail 0
✔  Script exited successfully (code 0)
```

```text
  20 passed (21.5s)
```

## Validações executadas

Node 24.18.0 e npm 10.6.0, com dependências instaladas pelo lockfile usando npm ci.
Nenhuma dependência foi adicionada.

| Comando                                  | Resultado                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| `VITEST_MAX_WORKERS=1 npm run validate`  | Verde: skills, arquitetura, docs, styleguide, formato, lint, testes, tipos, build e smoke. |
| `npm run test:rules` com Java 21 no PATH | Verde: 22 testes, somente demo-ai-chess/database ai-chess no emulador local.               |
| `npm run test:e2e`                       | Verde: 20 testes Chromium, incluindo regressões visuais existentes.                        |
| `git diff --check`                       | Sem erros de whitespace.                                                                   |

```text
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
Smoke test do bundle OK.
```

Duas repetições intermediárias do validate falharam no teste existente
“Médio e Difícil evitam perder a dama por uma torre protegida”, cuja busca possui
prazo de 1,2 s. A execução com um worker passou integralmente, sem modificar esse
teste, o motor ou os limites de cobertura. O primeiro teste da rota real no E2E
foi ajustado para a mensagem de configuração que o aplicativo efetivamente exibe.
Permanecem avisos de tooling de PostCSS e tamanho de chunk, sem falha nos gates.

## Fora do escopo

E-mail, gestão de roles, revogação pelo painel, reenvio, aprovação em lote,
publicação e acesso administrativo a jogos alheios.

## Limitações e pendências conhecidas

- A entrega inicial não incluiu deploy; a publicação autorizada posteriormente está
  registrada abaixo. A configuração da role do primeiro admin permanece externa.
- Projeto real, tokens criptográficos e App Check real não foram validados nesta
  implementação. E2E injeta serviços; autorização real de dados é testada no emulador.
- Fixture E2E é uma entrada separada e não faz parte de `npm run build` de produção.
- Nenhuma credencial, role ou dado remoto foi alterado.
- PR e CI remoto não foram executados; esse item da definição de concluído permanece
  pendente. Implementação, testes e documentação estão registrados na branch local.

## Como verificar manualmente

1. Preparar Firebase/App Check e publicação conforme o [guia local](../ai-local.md).
2. Entrar com conta Google verificada não aprovada em `/firebase` e solicitar acesso.
3. Entrar com conta cujo próprio membro tenha role admin e abrir Administração.
4. Aprovar/rejeitar um pedido, conferir confirmação e acompanhar o resultado na
   sessão original, sem novo login.
5. Remover a role por meio confiável e verificar limpeza do painel e negação das
   operações seguintes. Confirmar que contas comuns não listam pedidos alheios.

## Integração na branch ativa — 2026-10-16

A pedido do usuário, a implementação foi trazida por cherry-pick para
`codex/partidas-ia-firebase`, preservando os commits posteriores de experiência
Gemini e continuidade da avaliação. Os conflitos de documentação foram resolvidos
mantendo as duas seções. As fixtures foram consolidadas em vite.e2e.config.ts,
sem o script duplicado de build; envDir: false impede carregar arquivos .env
locais no build E2E e mantém esses testes independentes do projeto Firebase real.
A configuração de produção permanece separada.

Validações reais após integrar:

- `VITEST_MAX_WORKERS=1 npm run validate`: verde, 207 testes em 30 arquivos,
  60 testes de setup, 31 de backend, tipos, build e smoke.
- `npm run test:e2e`: 29 testes Chromium passaram, incluindo as duas funcionalidades.
- Regras/backend não precisaram de adaptações na resolução dos conflitos; os
  22 testes de emulador registrados acima continuam sendo a evidência desse gate.

```text
 Test Files  30 passed (30)
      Tests  207 passed (207)
All files          |   95.36 |     93.1 |   94.97 |   96.35 |
  29 passed (25.4s)
```

Nenhum push ou deploy foi realizado nesta integração.

## Publicação autorizada — 2026-10-16

O usuário autorizou explicitamente o deploy na conversa. Executados no projeto
`timekeeper-d9a0a`, com Node 24.18.0, npm 10.6.0 e Firebase CLI 15.22.4:

```bash
firebase deploy --only functions:ai-chess:aiChessAccess --project timekeeper-d9a0a --non-interactive
firebase deploy --only firestore:ai-chess --project timekeeper-d9a0a --non-interactive
```

Saídas reais:

```text
✔  functions[ai-chess:aiChessAccess(us-central1)] Successful create operation.
✔  Deploy complete!
✔  cloud.firestore: rules file firebase/firestore.rules compiled successfully
✔  firestore: deployed indexes in firebase/firestore.indexes.json successfully for ai-chess database
✔  firestore: released rules firebase/firestore.rules to cloud.firestore
✔  Deploy complete!
```

A consulta `gcloud functions describe` confirmou função de 2ª geração em
us-central1, runtime nodejs24 e estado ACTIVE. Uma chamada POST ao endpoint
aiChessAccess, sem tokens e com intenção de consulta própria, retornou:

```text
401
{"error":{"message":"Unauthenticated","status":"UNAUTHENTICATED"}}
```

O índice `accessRequests/CICAgJiUpoMK` foi criado com status ascendente,
createdAt descendente e ID ascendente. Estado acompanhado após publicação:
`READY`, confirmado por consulta administrativa na database ai-chess.

Antes da publicação, passaram novamente 31 testes de backend e 22 testes do
emulador, com projeto fictício demo-ai-chess. As validações de frontend registradas
acima não foram repetidas nesta tarefa de publicação. O teste HTTP comprova recusa
sem tokens; não substitui a validação funcional com Google, App Check e role real.

Não foram publicadas aiChessProbe, aiChessGame, Hosting ou outras databases.
Nenhuma role ou solicitação real foi criada. Alterações concorrentes da partida
ficaram fora do registro Git desta publicação; somente documentação foi alterada
nesta tarefa. O primeiro administrador deve possuir role admin no próprio membro,
configurada por meio administrativo confiável.
