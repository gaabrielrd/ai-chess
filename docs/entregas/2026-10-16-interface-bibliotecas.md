# Bibliotecas compactas, criação em modal e conta no header

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [interface Gemini e perfil](../tasks/interface-gemini-perfil.md)

## Objetivo

Simplificar o acesso e a gestão das partidas Gemini e locais com o mesmo tema
compacto, mantendo o tabuleiro, o motor e os jogos salvos.

## Funcionalidades entregues

- **Conta no header** — Jogar com Gemini, login Google, foto circular/nome e menu
  com e-mail/saída. Foto ausente ou falha usa iniciais. Interface sai da navegação;
  /styleguide permanece acessível diretamente.
- **Bibliotecas** — Gemini mostra login ou Meus jogos; partidas locais recebem
  linhas compactas com cor, dificuldade, lances, status, data e retomada. Exclusão
  local continua exigindo confirmação.
- **Criação em modal** — Nova partida abre Dialog nos dois modos, com campos no
  tema. Durante salvamento, botões e fechamento ficam bloqueados. Cancelar não
  altera jogos. Falhas de armazenamento têm recuperação dentro do modal.
- **Dropdowns no tema** — Select nativo personalizável no Chromium, inclusive
  acima do Dialog, com teclado, hover, foco e movimento reduzido preservados.
- **Catálogo confirmado** — painel de testes removido; backend consulta as
  evidências compartilhadas em settings/ai-models e mantém aprovação obrigatória.
  seed:models exige confirmação explícita e confere leitura após gravação.
- **Sessão sob demanda** — boot local sem Firebase; entrar em Gemini ou clicar
  login ativa uma assinatura compartilhada, mantida na navegação SPA.

## Critérios de aceite

- [x] Header com Gemini, login/perfil e menu de saída.
- [x] Biblioteca Gemini simplificada, sem painel de testes.
- [x] Biblioteca local com o mesmo tratamento e criação em modal.
- [x] Campos, estados, foco, Esc e bloqueio durante criação verificados.
- [x] Jogos locais, modo offline e tabuleiro preservados.
- [x] Registrar e reler 13 pares na database ai-chess, como confirmado pelo proprietário.
- [x] Validate, Chromium e emulador aprovados.

## Arquivos alterados

| Arquivo / área                                            | Mudança                                              |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `src/app/App.tsx`, `src/app/routes/index.tsx`             | Header, sessão e carregamento sob demanda            |
| `src/features/access`                                     | Sessão, perfil, biblioteca e modal Gemini            |
| `src/features/games/components/LocalGamesPage.tsx`        | Biblioteca local e modal sem alterar o tabuleiro     |
| `src/features/games/components/LocalLibrary.module.css`   | Linhas compactas e formulário local                  |
| `src/features/games/components/NewRemoteGame.tsx`         | Formulário embutido no modal                         |
| `src/features/ai-player`                                  | Catálogo sem painel de testes e estados recuperáveis |
| `src/shared/ui`                                           | Picker no tema e Dialog com fechamento bloqueável    |
| `functions/src/modelStore.mjs`, `scripts/seed-models.mjs` | Evidência administrativa compartilhada               |
| `docs`, `README.md`, `AGENTS.md`                          | Fluxo, comandos, arquitetura e ADR 0021              |

## Testes

| Teste                                                                        | Tipo          | Cobertura                                                               |
| ---------------------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------- |
| `AccessProvider.test.tsx`, `FirebasePage.test.tsx`, `firebaseAccess.test.ts` | React         | Ativação, assinatura única, identidade, menu, erros, revogação, criação |
| `LocalGamesPage.test.tsx`                                                    | React         | Criar/cancelar, bloqueio, preservar dados, retomar e excluir            |
| `AiCatalog.test.tsx`, `backendProbe.test.ts`                                 | React/serviço | Escolha dos pares, catálogo inválido e recuperação                      |
| `scripts/seed-models.test.mjs`                                               | Node          | Confirmação explícita e leitura após escrita                            |
| `scripts/firebase/models.test.mjs`                                           | Emulador      | Catálogo compartilhado e aprovação/revogação                            |
| `e2e/app.spec.ts`, `design.spec.ts`, `styleguide.spec.ts`                    | Chromium      | Offline, retomada, modal/picker, foco e geometria                       |

Saída real do validate:

```text
Test Files  26 passed (26)
Tests  180 passed (180)
All files | 95.65 | 93.1 | 95.29 | 96.35
ℹ tests 60
ℹ pass 60
ℹ fail 0
ℹ tests 25
ℹ pass 25
ℹ fail 0
Smoke test do bundle OK.
```

## Validações executadas

| Comando              | Resultado                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run validate`   | Verde: arquitetura, docs, styleguide estrito, formatação, lint, cobertura, ferramentas, backend, tipos, build e smoke |
| `npm run test:rules` | 17 passaram; somente demo-ai-chess no emulador                                                                        |
| `npm run test:e2e`   | 17 passaram no Chromium                                                                                               |
| `git diff --check`   | Sem erros                                                                                                             |

Saída real adicional:

```text
ℹ pass 17
ℹ fail 0
✔ Script exited successfully (code 0)
17 passed (22.3s)
Catálogo confirmado: 13 combinações · timekeeper-d9a0a / ai-chess · settings/ai-models
```

Inspeção visual das capturas locais de biblioteca, modal/picker e partida 1366×768
concluída. Referências do styleguide e das partidas foram atualizadas para o header
novo; Chromium confirmou as três resoluções sem alterar a geometria do tabuleiro.

## Fora do escopo

Sem novas dependências, regras Firestore, credenciais, mudança do motor, hosting,
interface mobile ou novo modelo. O seed registra a confirmação do proprietário;
não executa inferência nem alega ter realizado os testes reais relatados.

## Limitações e pendências conhecidas

O picker personalizado exige Chromium atualizado; outros navegadores têm fallback
nativo funcional. Boot direto no modo local não restaura sessão Firebase até
ativação explícita. Sucesso anterior de um modelo não garante disponibilidade
futura. Build mantém aviso de tamanho de chunk do SDK e aviso PostCSS existente.
CI/PR não foram executados nesta entrega local; não foi solicitado abrir PR.

## Como verificar manualmente

1. Abra /local: Nova partida abre modal; configure cor/nível e cancele com Esc.
2. Crie uma partida, jogue e volte à lista; confira status, retomada e exclusão confirmada.
3. Abra Jogar com Gemini, entre com Google; confira foto/nome e menu com e-mail/saída.
4. Abra Nova partida, escolha modelo/raciocínio e cor; confira os dropdowns no tema.
5. Navegue até /styleguide diretamente e confira um Select dentro do diálogo.

## Revisão e publicação — 2026-10-16

O catálogo compartilhado foi gravado e relido na database ai-chess, usando a
confirmação explícita do proprietário como evidência dos 13 pares. As funções
aiChessProbe e aiChessGame foram publicadas seletivamente no codebase ai-chess,
projeto timekeeper-d9a0a, região us-central1. Nenhum Hosting ou regra foi publicado.

```text
Catálogo confirmado: 13 combinações · timekeeper-d9a0a / ai-chess · settings/ai-models
✔  functions[ai-chess:aiChessGame(us-central1)] Successful update operation.
✔  functions[ai-chess:aiChessProbe(us-central1)] Successful update operation.
✔  Deploy complete!
```

A revisão final posicionou o menu de perfil acima dos painéis, corrigiu o título
da coluna para Último lance e eliminou trechos duplicados da documentação. O
emulador também confirma que registros compartilhados com versão ou estrutura
inválida não liberam configurações adicionais. Após esses ajustes, validate
passou com 26 arquivos/180 testes React, 60 testes de ferramentas e 25 de backend;
o emulador passou com 17 testes e o Chromium com `17 passed (21.1s)`.

A tela de login e o picker foram inspecionados visualmente. Perfil autenticado e
biblioteca Gemini foram cobertos por serviços injetados; a sessão de inspeção no
navegador não tinha login. Não foram feitas novas inferências de IA nesta revisão.

## Publicação seletiva confirmada

As duas funções foram atualizadas no projeto timekeeper-d9a0a, codebase ai-chess,
sem publicar funções alheias, regras ou hosting:

```text
✔ functions[ai-chess:aiChessGame(us-central1)] Successful update operation.
✔ functions[ai-chess:aiChessProbe(us-central1)] Successful update operation.
✔ Deploy complete!
```

O registro administrativo dos 13 pares já havia sido gravado e relido com sucesso.

A verificação HTTP pós-publicação recusou chamadas sem tokens em ambos os endpoints:

```text
aiChessProbe: HTTP 401
aiChessGame: HTTP 401
```

Esse teste não executou geração nem substitui os testes reais confirmados pelo proprietário.
