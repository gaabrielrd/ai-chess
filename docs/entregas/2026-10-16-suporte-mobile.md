# Suporte mobile no navegador

- **Data**: 2026-10-16
- **Branch**: `codex/suporte-mobile`
- **Plano de origem**: plano aprovado na conversa

## Objetivo

Permitir jogar AI Chess pelo navegador de celular, com toque e layout a partir
de 360 px, preservando modos local/Gemini e as resoluções desktop existentes.

## Funcionalidades entregues

- Navegação em duas linhas, conta e controles alcançáveis por toque.
- Tabuleiro quadrado com avaliação alinhada; painel abaixo em telas até 1000 px.
  Profundidade tem espaço próprio; nomes, capturas e relógios podem quebrar linha.
- Histórico com rolagem própria e limite de 240 px no layout compacto.
- Toques em origem/destino para jogadas e pré-movimentos; promoção explícita,
  cancelamento e confirmações. Rolagem iniciada no board não arrasta peças.
- Mouse/caneta preservam arraste, inclusive em janela estreita.
- Bibliotecas local/Gemini e administração com linhas empilhadas; personalização
  com opções e prévia em uma coluna no celular.
- Diálogos acompanham a visualViewport e mantêm corpo rolável e ações alcançáveis.
  Campos de 16 px e controles de toque com mínimo de 44 px; casas dividem o board.
- Mesmo backend, regras, armazenamento e contratos de tempo/autorização existentes.

## Critérios de aceite

- [x] Sem overflow horizontal em 360, 390, 430, 768 e 844 px, incluindo paisagem.
- [x] Criar, jogar, retomar, confirmar/cancelar e promover por toque.
- [x] Pré-movimentos nas duas orientações, sem duplicar lances; limpar por botão.
- [x] Rotação preserva partida e quantidade de lances.
- [x] Diálogos preservam foco e ações na redução simulada da área visível.
- [x] Layout e referências desktop preservados, sem atualizar snapshots.
- [x] Validações locais, revisão do diff e documentação atualizada.
- [ ] Verificação manual Android/Chrome e iPhone/Safari reais: login Google,
      App Check, teclado virtual, bloqueio de tela e retomada.
- [ ] CI do PR: não foi aberto PR nem houve publicação nesta entrega local.

## Arquivos alterados

| Arquivo/área                                                                                             | Mudança                                                 |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `src/app/App.module.css`                                                                                 | Header e margens responsivos.                           |
| `src/app/components/StyleguidePage.module.css`                                                           | Referência em coluna única no celular.                  |
| `src/styles/global.css`, `src/styles/tokens.css`                                                         | Largura mínima de 360 px e tokens de toque.             |
| `src/shared/ui/index.tsx`, `src/shared/ui/UI.module.css`                                                 | Dialog/visualViewport e controles compactos.            |
| `src/features/chess/components`                                                                          | Entrada touch e capturas com quebra de linha.           |
| `src/features/games/components`                                                                          | Partida, bibliotecas, relógios/status e justificativas. |
| `src/features/access/components`, `src/features/admin/components`                                        | Conta, biblioteca Gemini e administração.               |
| `src/features/customization/components/Customization.module.css`                                         | Opções e preview empilhados.                            |
| `src/features/home/components/HomePage.module.css`                                                       | Espaçamento da entrada mobile.                          |
| `src/shared/ui/tests/UI.test.tsx`, `src/features/chess/tests/ChessBoard.drag.test.tsx`                   | Teclado virtual simulado e entrada touch.               |
| `e2e/mobile.spec.ts`, `e2e/fixtures/access-admin.tsx`, `e2e/fixtures/access-admin.html`                  | Matriz mobile e serviço de biblioteca simulado.         |
| `README.md`, `AGENTS.md`, `docs/prd.md`, `docs/architecture.md`, `docs/styleguide.md`, `docs/testing.md` | Contrato mobile, limites e forma de validar.            |
| `docs/decisions/0028-suporte-mobile.md`                                                                  | Decisão de ampliar a plataforma web.                    |

## Testes

- `ChessBoard.drag.test.tsx`: touch não inicia arraste; seleção emite um movimento.
- `UI.test.tsx`: alteração da área visível e remoção de listeners do Dialog.
- `e2e/mobile.spec.ts`: 14 casos com viewport móvel/toque, criação e retomada,
  rotação, geometria, promoção, confirmações, personalização, justificativa,
  pré-movimentos, biblioteca Gemini, administração, rolagem CDP, área visível
  reduzida e mouse em janela estreita.
- Suíte E2E existente: desktop, imagens, relógios, teclado, mouse e workers.

Saída real da validação completa:

```text
 Test Files  41 passed (41)
      Tests  329 passed (329)
All files          |   95.83 |    93.83 |   95.79 |   96.84 |
ℹ tests 62
ℹ pass 62
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
Smoke test do bundle OK.
```

Saída real do navegador:

```text
  84 passed (1.8m)
```

Depois da suíte completa, foi acrescentado e executado o caso de arraste com mouse
em janela estreita:

```text
  1 passed (5.5s)
```

As imagens mobile de 360 e 768 px foram inspecionadas. Os snapshots desktop
existentes passaram sem atualização. Os 85 casos E2E acima são a soma da suíte
completa com o caso adicional, não uma única execução de 85 testes.

## Validações executadas

| Comando                                                                                | Resultado                                                             |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `npm run validate` com `VITEST_MAX_WORKERS=1`                                          | Verde; cobertura, setup/backend, tipos, build e smoke.                |
| `npm run test:e2e`                                                                     | 84 passaram, incluindo 13 mobile e os projetos chromium/chromium-dev. |
| `npm run test:e2e -- e2e/mobile.spec.ts --project=chromium --grep 'arraste com mouse'` | 1 passou.                                                             |
| `git diff --check`                                                                     | Sem erros de whitespace.                                              |

Node 24.18.0 e npm 10.6.0 do cache local, sem instalar dependências. A primeira
validação concorrente com Chromium falhou em um teste existente do motor com
orçamento de tempo. Reexecutada com um worker, toda a suíte passou, sem mudar
engine, asserções ou limites de cobertura. Um erro de tipagem no teste novo foi
corrigido antes da validação verde. Avisos existentes de PostCSS e tamanho de
chunk não impedem build ou testes.

## Fora do escopo

Aplicativo nativo, PWA/instalação, novas modalidades, mudança de autenticação,
novos formatos de dados, deploy, migração e dependências adicionais.

## Limitações e pendências conhecidas

Emulação Chromium e visualViewport simulada não comprovam teclado virtual,
login, atestação, descarte de abas ou bloqueio de tela em aparelhos reais. Esses
itens continuam pendentes conforme a lista acima. CI depende de PR futuro.
Os relógios continuam correndo ao abrir diálogos ou sair, conforme regra existente.
`CLAUDE.md` permanece coerente: delega as regras ao `AGENTS.md` atualizado.

## Como verificar manualmente

1. Abrir a home no celular e entrar em Partidas locais.
2. Criar partida com relógio, tocar na origem/destino e retornar à biblioteca.
3. Retomar, girar a tela e conferir posição, histórico e relógios.
4. Abrir Personalização; verificar prévias, rolagem, Aplicar e Cancelar.
5. No Gemini com conta aprovada, validar login/App Check, criação, justificativa,
   pré-movimentos, promoção, erro/recuperação e retomada após bloquear a tela.
6. Com role administrativa, abrir filtro e confirmação de uma solicitação de teste.
   Registrar navegador, versão, aparelho e resultado sem usar dados alheios.
