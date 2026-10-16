# Regras de leitura da database ai-chess

- **Data**: 2026-10-16
- **Branch**: `codex/firestore-regras`
- **Plano de origem**: plano apresentado na conversa: preparar regras de leitura,
  índice e testes antes da publicação.

## Objetivo

Preparar a correção do bloqueio total de leitura informado pelo usuário, mantendo
a aprovação administrativa e o isolamento das partidas entre contas.

## Funcionalidades entregues

- Sessões com e-mail verificado podem consultar a própria aprovação.
- Membros aprovados podem consultar somente os próprios jogos.
- Clientes não podem aprovar membros nem escrever jogos.
- Configuração de deploy contém exclusivamente a database ai-chess.
- Índice composto atende à consulta existente por proprietário e última jogada.

## Critérios de aceite

- [x] Leitura do próprio membro, inclusive pendente ou ausente.
- [x] Listagem de membros e autoaprovação negadas.
- [x] Jogos exigem aprovação booleana verdadeira e propriedade pelo UID.
- [x] Consultas sem filtro de propriedade são negadas.
- [x] Revogação bloqueia novas leituras e consultas de jogos.
- [x] Escritas, subcoleções e demais caminhos continuam negados.
- [x] Testes reais das regras no emulador e validate verdes.

## Arquivos alterados

| Arquivo                                                                    | Mudança                                       |
| -------------------------------------------------------------------------- | --------------------------------------------- |
| `firebase.json`                                                            | Destino único e configuração do emulador      |
| `firebase/firestore.rules`                                                 | Política de leitura e negação de escrita      |
| `firebase/firestore.indexes.json`                                          | Índice da consulta de jogos                   |
| `scripts/firebase/firestore.rules.test.mjs`                                | Testes REST de permissões no emulador         |
| `package.json`                                                             | Comando test:rules                            |
| `.gitignore`                                                               | Logs locais do emulador                       |
| `README.md`, `docs/ai-local.md`, `docs/architecture.md`, `docs/testing.md` | Operação, publicação e limites                |
| `AGENTS.md`                                                                | Destino de deploy e gate de testes das regras |

## Testes

Onze testes de configuração e autorização, sem novas dependências, executados
com Firebase CLI 15.22.4, Java 21 e emulador Firestore 1.21.0. Projeto fictício
demo-ai-chess, database ai-chess, sem credenciais reais.

```text
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
✔ Script exited successfully (code 0)
```

## Validações executadas

| Comando                                  | Resultado          |
| ---------------------------------------- | ------------------ |
| `npm run test:rules` (Java 21 no PATH)   | 11 testes passaram |
| `npm run validate` (Node 24, npm 10.6.0) | Verde              |
| `git diff --check`                       | Sem erros          |

Trechos reais da validação:

```text
Test Files  17 passed (17)
     Tests  100 passed (100)
Statements   : 95.63% ( 592/619 )
Branches     : 95.07% ( 541/569 )
Functions    : 94.81% ( 183/193 )
Lines        : 95.81% ( 527/550 )
ℹ tests 50
ℹ pass 50
ℹ fail 0
Smoke test do bundle OK.
```

## Fora do escopo

Publicação remota, criação de membro real, escrita de partidas e chamadas de IA.
Nenhuma alteração de interface ou dependência nova.

## Limitações e pendências conhecidas

- Publicação das regras e construção do índice no projeto real pendentes.
- App Check, login e comportamento remoto não são comprovados pelo emulador.
- Regras Firestore não autorizam chamadas de AI Logic.
- Build mantém aviso do chunk Firebase maior que 500 kB.
- CI e E2E não executados nesta entrega; não houve alteração de interface.
- Exclusões preexistentes em skills/frontend-skill não pertencem à entrega.

## Como verificar manualmente

1. Siga [o procedimento de publicação](../ai-local.md) com a CLI autenticada.
2. Como administrador, crie members/e-mail-em-minúsculas com approved booleano true
   na database ai-chess; aguarde o índice ficar pronto.
3. Recarregue /firebase e confira a listagem vazia ou os próprios jogos.
4. Revogue a aprovação pelo console e confira o bloqueio do acesso.
