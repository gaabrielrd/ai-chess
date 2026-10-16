# Barra de avaliação da posição local

- **Data**: 2026-10-16
- **Branch**: `codex/local-chess-engine`
- **Plano de origem**: [barra de avaliação](../tasks/barra-avaliacao.md)

## Objetivo

Estimar qual jogador tem vantagem na posição atual, com uma barra ao lado do
tabuleiro das partidas locais.

## Funcionalidades entregues

- **Avaliação local** — reutiliza a busca do motor com até dois meios-lances,
  independente da dificuldade escolhida para o adversário, sem rede.
- **Barra orientada** — faixa clara corresponde às brancas e acompanha a
  orientação do tabuleiro. Pontuação em peões: positivo favorece brancas,
  negativo favorece pretas. Tooltip e texto acessível identificam você/computador.
- **Atualização por posição** — novas jogadas e retomada recalculam a estimativa;
  análises canceladas não sobrescrevem resultados novos. Não persiste avaliações
  nem altera as jogadas.
- **Estados explícitos** — analisando, indisponível, equilibrada, mate e empate.
  Resultados encerrados por desistência/acordo prevalecem sobre a estimativa.
- **Layout preservado** — altura da barra acompanha o tabuleiro nas três
  resoluções; histórico mantém rolagem interna. Movimento reduzido é respeitado.

## Critérios de aceite

- [x] Posição, jogadas e retomada produzem avaliação atualizada sem gravar lances.
- [x] Sinal e identificação textual distinguem cores e jogador/computador.
- [x] Orientação, carregamento, erro, empate, mate e resultado final cobertos.
- [x] Busca cancelável, sem rede e independente do nível do adversário.
- [x] Testes, validate e layout nas três resoluções passaram.

## Arquivos alterados

| Arquivo                                                                                     | Mudança                                                              |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `src/features/ai-player/services/localEngine.ts`                                            | Compartilha a busca e expõe pontuação, mate e empate.                |
| `src/features/ai-player/index.ts`                                                           | API pública de análise e barra.                                      |
| `src/features/ai-player/components/EvaluationBar.tsx`                                       | Componente acessível e análise cancelável.                           |
| `src/features/ai-player/components/EvaluationBar.module.css`                                | Faixas, orientação, legenda e movimento reduzido.                    |
| `src/features/games/components/LocalGamesPage.tsx`                                          | Integra a barra ao jogo local.                                       |
| `src/features/games/components/LocalGamesPage.module.css`                                   | Reserva espaço mantendo dimensões do tabuleiro.                      |
| `src/features/ai-player/tests/localEngine.test.ts`                                          | Perspectiva, vantagem material, equilíbrio, término e cancelamento.  |
| `src/features/ai-player/tests/EvaluationBar.test.tsx`                                       | Estados, sinais, orientação, escala e resposta antiga.               |
| `src/features/games/tests/LocalGamesPage.test.tsx`                                          | Isola o componente com suíte própria para evitar buscas redundantes. |
| `e2e/app.spec.ts`, `e2e/design.spec.ts`                                                     | Retomada da avaliação, orientação, alinhamento e regressão visual.   |
| `e2e/__screenshots__/darwin/`                                                               | Três imagens da partida com a barra.                                 |
| `README.md`, `docs/prd.md`, `docs/architecture.md`, `docs/testing.md`, `docs/styleguide.md` | Uso, contrato e limites da estimativa.                               |
| `docs/tasks/barra-avaliacao.md`                                                             | Plano apresentado antes da implementação.                            |

## Testes

| Teste                    | Tipo       | O que cobre                                                                                                                      |
| ------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `localEngine.test.ts`    | Unidade    | Avaliação branca/negra independente do turno, equilíbrio, mate/empate e cancelamento.                                            |
| `EvaluationBar.test.tsx` | Componente | Vantagem em ambas as cores, humano/computador, orientação, escala, zero arredondado, loading/erro e resultado antigo descartado. |
| `e2e/app.spec.ts`        | Chromium   | Jogadas/retomada da pontuação, pretas e fluxo local sem rede.                                                                    |
| `e2e/design.spec.ts`     | Chromium   | Altura/alinhamento nas três resoluções, histórico e imagens.                                                                     |

Saída real da suíte incluída no validate:

```text
 Test Files  21 passed (21)
      Tests  144 passed (144)
All files          |   96.67 |    96.05 |   95.63 |    96.8 |
ℹ pass 57
ℹ fail 0
ℹ pass 7
ℹ fail 0
```

Cobertura: statements 96,67%, branches 96,05%, functions 95,63%, lines 96,8%.

## Validações executadas

Node v24.18.0 e npm 10.6.0 do ambiente, na worktree separada.

| Comando                                  | Resultado                                                            |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `npm run validate`                       | Verde: 144 Vitest, 57 setup e 7 backend; lint, tipos, build e smoke. |
| `npm run test:e2e -- --update-snapshots` | 14 passaram, incluindo os três layouts.                              |
| `npm run test:e2e -- e2e/design.spec.ts` | 5 passaram sem regenerar imagens; referências estáveis.              |
| `npm run check:docs`                     | Verde.                                                               |

Trechos reais:

```text
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
Smoke test do bundle OK.
14 passed (17.7s)
5 passed (7.3s)
```

Na primeira rodada visual, quatro testes detectaram rolagem vertical extra de
2 px pela altura da legenda. A altura de linha foi corrigida e os testes passaram
sem alterar seus limites. Uma rodada unitária também detectou timeout da jornada
por análises redundantes; a barra é testada em suíte própria e a integração real
permanece coberta pelo Chromium.

Revisão do diff sem achados bloqueadores. Captura final de 1280 × 720 inspecionada
visualmente: barra alinhada e tabuleiro, histórico e controles preservados.
Nenhuma dependência, credencial ou regra de acesso alterada.

## Fora do escopo

Stockfish, probabilidade de vitória, Elo, variantes, análise de histórico e jogos
conectados. A barra não modifica a política de jogadas ou a negociação de empate.

## Limitações e pendências conhecidas

Estimativa heurística com horizonte curto; o orçamento pode reduzir a profundidade.
A escala visual satura em ±10 peões, mantendo a pontuação real no texto. O build
mantém o aviso do chunk Firebase acima de 500 kB. Sem publicação ou CI de PR.

## Como verificar manualmente

1. Execute `npm run dev` na worktree e abra uma partida em `/local`.
2. Observe a barra, passe o ponteiro e faça um lance; aguarde a análise.
3. Recarregue a página: a posição e a avaliação são restauradas/recalculadas.
4. Crie uma partida com pretas: a faixa clara fica no topo.
5. Desista ou aceite empate: a barra informa o resultado encerrado.

## Integração na branch ativa — 2026-10-16

A pedido do usuário, os commits da worktree foram aplicados à branch
`codex/partidas-ia-firebase` como `72400d2` (motor) e `37874f9` (barra).
Conflitos em README, arquitetura e testes foram resolvidos preservando também
a documentação das partidas conectadas.

Na integração, o layout compartilhado exigiu isolar o espaço extra da barra na
classe `withEvaluation`, aplicada somente à tela local. O CSS base continua com
as medidas anteriores para a tela remota. Alterações: LocalGamesPage.tsx,
LocalGamesPage.module.css e documentação de arquitetura. Revisão do diff sem
achados bloqueadores; nenhum dado, regra Firebase ou dependência alterado.

Validação real da combinação:

```text
 Test Files  25 passed (25)
      Tests  159 passed (159)
All files          |   96.39 |    95.24 |   95.12 |   96.83 |
ℹ pass 57
ℹ fail 0
ℹ pass 17
ℹ fail 0
Smoke test do bundle OK.
14 passed (17.8s)
```

`npm run validate` e `npm run test:e2e` passaram na branch ativa. O Chromium
verificou as referências existentes sem regenerá-las. O build também apresenta
um aviso PostCSS sobre a opção `from`, sem falha dos gates. As exclusões locais
preexistentes em `skills/frontend-skill` foram preservadas fora dos commits;
as cópias ignoradas de skills foram sincronizadas com as 11 fontes presentes.
