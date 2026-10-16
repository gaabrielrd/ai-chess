# Peças capturadas ao lado dos nomes

- **Data**: 2026-10-16
- **Branch**: `codex/partidas-ia-firebase`
- **Plano de origem**: [Peças capturadas](../tasks/pecas-capturadas.md)

## Objetivo

Consultar as peças capturadas por cada jogador junto ao nome, sem reduzir o tabuleiro.

## Funcionalidades entregues

- Listas compactas nas faixas de Você e do adversário, em partidas locais e Gemini.
- SVGs do tabuleiro, cor da peça adversária e agrupamento por tipo, com labels acessíveis.
- Capturas derivadas dos lances: retomada, en passant e captura de peça promovida.
- Lista atualizada com a posição exibida; nenhuma persistência adicional.

## Critérios de aceite

- [x] Cada faixa mostra peças capturadas por aquele jogador, nas duas orientações.
- [x] Sem capturas, a lista não ocupa espaço visual.
- [x] En passant e promoções são contabilizados pelos lances reais.
- [x] Peças ausentes no FEN inicial não são inventadas como capturas.
- [x] Retomada e atualização preservam os dados e a geometria do tabuleiro.

## Arquivos alterados

| Área                                                            | Mudança                                                   |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| `src/features/chess/model/position.ts`                          | Resultado do replay inclui capturas separadas por jogador |
| `src/features/chess/components/CapturedPieces.tsx` e CSS Module | SVGs compactos, nomes e cores                             |
| `src/features/chess/index.ts`                                   | Exportação pública                                        |
| LocalGamesPage e RemoteGamePage                                 | Capturas nas duas faixas                                  |
| Testes chess/games e fixture/spec E2E                           | Cálculo, atualização, retomada e geometria                |
| Styleguide e plano                                              | Contrato visual e critérios                               |

## Testes

CapturedPieces.test.tsx cobre atribuição, en passant, promoção/captura de peça
promovida, FEN inicial, ordenação e remoção de captura revertida. RemoteGamePage
cobre atualização recebida com humano de pretas. Chromium confere as listas,
recarga e tabuleiro nas três resoluções, com serviço simulado.

```text
Test Files  31 passed (31)
Tests  212 passed (212)
All files | 95.4 | 93.31 | 95.02 | 96.39
ℹ tests 60
ℹ pass 60
ℹ fail 0
ℹ tests 31
ℹ pass 31
ℹ fail 0
Smoke test do bundle OK.
30 passed (27.3s)
```

## Validações executadas

- `npm run validate` — verde, incluindo cobertura, lint, tipos, build e smoke.
- `npm run test:e2e` — 30 testes passaram no Chromium.
- Typecheck e documentação conferidos após acrescentar o cenário E2E de capturas.
- git diff --check sem erros; captura visual inspecionada em 1440×900.

## Fora do escopo

Sem pontuação material, novo armazenamento, dependência, alteração de regras,
backend ou publicação. Alterações de acesso/admin de outra tarefa foram preservadas.

## Limitações e pendências conhecidas

Chromium usa serviços simulados nos testes de Gemini; não houve nova inferência
ou login real. CI/PR remoto não executado. Permanecem os avisos existentes de
PostCSS e tamanho de chunk Firebase.

## Como verificar manualmente

1. Abra uma partida local ou Gemini e capture uma peça.
2. Confira a peça adversária junto ao nome de quem capturou.
3. Recarregue a partida e confirme a lista restaurada.

## Ajuste de espaçamento e alinhamento — 2026-10-16

A sobreposição entre peças foi reduzida de 12 para 4 px, usando o token de
espaçamento. O status Sua vez/Gemini pensando ficou centralizado no espaço entre
identificação/capturas e cor do modelo. A revisão altera apenas dois CSS Modules;
o tabuleiro e os dados permanecem com o mesmo comportamento.

Validação completa verde: 31 arquivos/212 testes React, 60 de ferramentas e 31 de
backend; build e smoke aprovados. A seleção Chromium de processamento, capturas e
geometria nas três resoluções passou com `5 passed (4.6s)`. Captura visual final
inspecionada. Não foram adicionados testes para espelhar as duas regras de CSS.
